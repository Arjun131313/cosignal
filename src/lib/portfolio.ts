import type { LenderReceiptRow, LoanExtensionRow, LoanLabelRow, RepaymentRow } from "./database.types";
import { dueDates } from "./repayment-plan";
import { daysUntil } from "./repayments";

/**
 * Where an investor's own money is. Figures come from their loan records and
 * their private payment notes, and are shown to nobody else. It adds up; it
 * never says whether a spread is good or bad.
 */

const repaid = (r: RepaymentRow) => r.outcome !== "outstanding" && r.outcome !== "overdue";

export type Slice = { name: string; pounds: number; share: number; loans: number };
export type Portfolio = {
  /** Lent on open loans, less any capital the investor noted as received on them. */
  outstanding: number;
  /** Loans both sides confirmed as paid over and repaid, plus capital noted as received on open ones. */
  returned: number;
  views: { key: string; title: string; slices: Slice[]; unlabelled: boolean }[];
  /** Outcomes of finished loans, and open ones past their date. */
  history: { onTime: number; late: number; repaid: number; unsupported: number; overdue: number };
};

export const NOT_SAID = "Not labelled";
const WHEN = ["Past the due date", "Within 3 months", "3 to 6 months", "6 to 12 months", "More than a year away"] as const;

function whenDue(due: string, today: string): (typeof WHEN)[number] {
  const days = daysUntil(due, today);
  return days < 0 ? WHEN[0] : days <= 91 ? WHEN[1] : days <= 183 ? WHEN[2] : days <= 365 ? WHEN[3] : WHEN[4];
}

export function portfolio(
  rows: readonly RepaymentRow[],
  receipts: readonly LenderReceiptRow[],
  labels: readonly LoanLabelRow[],
  extensions: readonly LoanExtensionRow[],
  about: (dealId: string) => { title: string; operator: string | null },
  today: string,
): Portfolio {
  const capital = new Map<string, number>();
  for (const r of receipts) capital.set(r.deal_id, (capital.get(r.deal_id) ?? 0) + r.capital_pence / 100);
  const label = new Map(labels.map((l) => [l.deal_id, l]));
  const open = rows
    .filter((r) => !repaid(r))
    .map((r) => {
      const back = Math.min(r.amount_pounds, capital.get(r.deal_id) ?? 0);
      return { r, left: r.amount_pounds - back, back, due: dueDates(r.due_on, extensions.filter((x) => x.deal_id === r.deal_id)).now ?? r.due_on };
    });
  const outstanding = open.reduce((t, o) => t + o.left, 0);

  const split = (name: (o: (typeof open)[number]) => string): Slice[] => {
    const by = new Map<string, Slice>();
    for (const o of open) {
      if (o.left <= 0) continue;
      const s = by.get(name(o)) ?? { name: name(o), pounds: 0, share: 0, loans: 0 };
      s.pounds += o.left;
      s.loans += 1;
      by.set(s.name, s);
    }
    return [...by.values()].map((s) => ({ ...s, share: outstanding ? s.pounds / outstanding : 0 })).sort((a, b) => Number(a.name === NOT_SAID) - Number(b.name === NOT_SAID) || b.pounds - a.pounds || a.name.localeCompare(b.name));
  };
  const view = (key: string, title: string, slices: Slice[]) => ({ key, title, slices, unlabelled: slices.some((s) => s.name === NOT_SAID) });
  const due = split((o) => whenDue(o.due, today)).sort((a, b) => WHEN.indexOf(a.name as (typeof WHEN)[number]) - WHEN.indexOf(b.name as (typeof WHEN)[number]));

  return {
    outstanding,
    returned: rows.filter((r) => repaid(r) && r.transfer_confirmed).reduce((t, r) => t + r.amount_pounds, 0) + open.reduce((t, o) => t + o.back, 0),
    views: [
      view("operator", "Operator", split((o) => about(o.r.deal_id).operator ?? NOT_SAID)),
      view("project", "Project", split((o) => label.get(o.r.deal_id)?.project ?? NOT_SAID)),
      view("area", "Area", split((o) => label.get(o.r.deal_id)?.region ?? NOT_SAID)),
      view("strategy", "Strategy", split((o) => label.get(o.r.deal_id)?.strategy ?? NOT_SAID)),
      view("due", "When it is due, counting any later date you accepted", due),
    ],
    history: {
      onTime: rows.filter((r) => r.outcome === "repaid_on_time").length,
      late: rows.filter((r) => r.outcome === "repaid_late").length,
      repaid: rows.filter((r) => r.outcome === "repaid" && r.transfer_confirmed).length,
      unsupported: rows.filter((r) => repaid(r) && !r.transfer_confirmed).length,
      overdue: rows.filter((r) => r.outcome === "overdue").length,
    },
  };
}

/** Open loans falling due within `days` of each other, largest total first. Null when no two do. */
export function dueTogether(loans: readonly { id: string; pounds: number; due: string }[], days = 30): { ids: string[]; pounds: number; from: string; to: string } | null {
  const sorted = [...loans].sort((a, b) => a.due.localeCompare(b.due));
  let best: { ids: string[]; pounds: number; from: string; to: string } | null = null;
  sorted.forEach((first, i) => {
    const group = sorted.slice(i).filter((l) => daysUntil(l.due, first.due) <= days);
    const pounds = group.reduce((t, l) => t + l.pounds, 0);
    if (group.length > 1 && (!best || pounds > best.pounds)) best = { ids: group.map((l) => l.id), pounds, from: first.due, to: group[group.length - 1].due };
  });
  return best;
}
