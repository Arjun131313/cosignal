import type { DealParty, LoanExtensionRow, MilestoneStateRow, MyDealRow, RepaymentRow } from "./database.types";
import { dueDates, planOpen } from "./repayment-plan";
import { formatDate } from "./format";
import { daysUntil } from "./repayments";

/**
 * The signed-in dashboard: what needs the member's attention across all their
 * loan records. Every status comes from the database; this only sorts and
 * labels. Nothing here sends anything or moves money.
 */

export type AttentionKind = "confirm" | "disputed" | "delayed" | "invite" | "overdue" | "due_soon" | "extension" | "plan";

export type AttentionItem = {
  kind: AttentionKind;
  dealId: string;
  title: string;
  detail: string;
  /** Lower comes first. */
  rank: number;
};

const RANK: Record<AttentionKind, number> = { overdue: 0, disputed: 1, confirm: 2, delayed: 3, extension: 2, plan: 4, due_soon: 4, invite: 5 };

function myPosition(m: MilestoneStateRow, me: DealParty) {
  return me === "operator" ? m.operator_position : m.investor_position;
}
function theirPosition(m: MilestoneStateRow, me: DealParty) {
  return me === "operator" ? m.investor_position : m.operator_position;
}

/**
 * Steps the other side has confirmed and the member has not answered yet,
 * plus disputes and delays, overdue and soon-due repayments, and invitations
 * still waiting for the other party.
 */
export function attentionItems(
  deals: readonly MyDealRow[],
  states: ReadonlyMap<string, readonly MilestoneStateRow[]>,
  repayments: readonly RepaymentRow[],
  today: string,
  plans: { extensions: readonly LoanExtensionRow[]; planned: ReadonlySet<string> } = { extensions: [], planned: new Set() },
): AttentionItem[] {
  const items: AttentionItem[] = [];
  for (const d of deals) {
    if (d.status === "invited") {
      items.push({ kind: "invite", dealId: d.id, title: d.title, detail: "Waiting for the other party to join with your code", rank: RANK.invite });
      continue;
    }
    if (d.status !== "active") continue;
    for (const m of states.get(d.id) ?? []) {
      if (m.status === "one_party" && myPosition(m, d.my_side) === null && theirPosition(m, d.my_side) === "confirm") {
        items.push({ kind: "confirm", dealId: d.id, title: d.title, detail: `The other side confirmed "${m.title}". Confirm or dispute it.`, rank: RANK.confirm });
      } else if (m.status === "disputed") {
        items.push({ kind: "disputed", dealId: d.id, title: d.title, detail: `"${m.title}" is disputed. The history shows who said what.`, rank: RANK.disputed });
      } else if (m.status === "delayed") {
        items.push({ kind: "delayed", dealId: d.id, title: d.title, detail: `A delay was reported on "${m.title}".`, rank: RANK.delayed });
      }
    }
  }
  for (const r of repayments) {
    if (r.deal_status !== "active") continue;
    if (r.outcome !== "overdue" && r.outcome !== "outstanding") continue;
    const mine = plans.extensions.filter((x) => x.deal_id === r.deal_id);
    const due = dueDates(r.due_on, mine);
    if (r.my_side === "investor" && due.waiting) {
      items.push({ kind: "extension", dealId: r.deal_id, title: r.title, detail: `The operator asks for more time, until ${formatDate(mine.find((x) => !x.answer)!.new_due_on)}. Accept or refuse.`, rank: RANK.extension });
    }
    if (r.my_side === "operator" && !plans.planned.has(r.deal_id) && r.terms_match && planOpen(due.now, today)) {
      items.push({ kind: "plan", dealId: r.deal_id, title: r.title, detail: "Tell the lender how you will repay this loan.", rank: RANK.plan });
    }
    if (r.outcome === "overdue") {
      const agreed = due.extended && daysUntil(due.now!, today) >= 0 ? `. The lender accepted a later date here, ${formatDate(due.now)}. The original date still counts` : "";
      items.push({ kind: "overdue", dealId: r.deal_id, title: r.title, detail: `Repayment was due ${-daysUntil(r.due_on, today)} ${daysUntil(r.due_on, today) === -1 ? "day" : "days"} ago and is not confirmed by both${agreed}`, rank: RANK.overdue });
    } else if (r.outcome === "outstanding") {
      const days = daysUntil(r.due_on, today);
      if (days >= 0 && days <= 30) {
        items.push({ kind: "due_soon", dealId: r.deal_id, title: r.title, detail: days === 0 ? "Repayment due today" : `Repayment due in ${days} ${days === 1 ? "day" : "days"}`, rank: RANK.due_soon });
      }
    }
  }
  return items.sort((a, b) => a.rank - b.rank || a.title.localeCompare(b.title));
}

/** The next open repayments, soonest first. */
export function upcomingRepayments(rows: readonly RepaymentRow[], limit = 5): RepaymentRow[] {
  return rows
    .filter((r) => r.deal_status === "active" && (r.outcome === "outstanding" || r.outcome === "overdue"))
    .sort((a, b) => a.due_on.localeCompare(b.due_on))
    .slice(0, limit);
}

/** Share of live steps confirmed by both, across every active loan. */
export function confirmedShare(states: ReadonlyMap<string, readonly MilestoneStateRow[]>): { both: number; total: number } {
  let both = 0;
  let total = 0;
  for (const rows of states.values()) {
    for (const m of rows) {
      if (m.status === "cancelled") continue;
      total += 1;
      if (m.status === "both" || m.status === "evidence") both += 1;
    }
  }
  return { both, total };
}

/** Message previews are cut to one line so a dashboard never shows a whole conversation. */
export function previewText(body: string, max = 90): string {
  const flat = body.replace(/\s+/g, " ").trim();
  return flat.length <= max ? flat : `${flat.slice(0, max - 1).trimEnd()}…`;
}
