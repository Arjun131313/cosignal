import type { LenderReceiptRow, MyDealRow, RepaymentRow } from "./database.types";
import { formatDate, formatPounds } from "./format";

/**
 * An investor's own lending. The loans come from the loan records; who they
 * lent to (before the operator joins) and the payments received are private
 * notes (20261223000420). Nothing here changes a loan record.
 */

const MONEY = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" });
/** "£800.50", or "£20,000" when there are no pence. */
export const formatPence = (pence: number) => (pence % 100 ? MONEY.format(pence / 100) : formatPounds(pence / 100));

/** Pence from "£1,250.50"; 0 for an empty box; NaN for anything else. */
export function penceFrom(value: string): number {
  const v = value.replace(/[£,\s]/g, "");
  if (!v) return 0;
  return /^\d{1,9}(\.\d{1,2})?$/.test(v) ? Math.round(Number(v) * 100) : Number.NaN;
}

export type OperatorGroup = { key: string; name: string | null; joined: boolean; loans: number; openPounds: number; overdue: number; nextDue: string | null; dealIds: string[] };

/** Loans lent, grouped by operator: by account once they have joined, by the name typed before that. */
export function byOperator(rows: readonly RepaymentRow[], deals: readonly MyDealRow[], names: ReadonlyMap<string, string>): OperatorGroup[] {
  const dealById = new Map(deals.map((d) => [d.id, d]));
  const groups = new Map<string, OperatorGroup>();
  for (const r of rows.filter((x) => x.my_side === "investor")) {
    const deal = dealById.get(r.deal_id);
    const joined = r.deal_status === "active";
    const typed = names.get(r.deal_id) ?? null;
    // Each loan nobody has named stays on its own: two of them may be different people.
    const key = joined && deal?.counterparty_id ? `member:${deal.counterparty_id}` : typed ? `typed:${typed.toLowerCase().replace(/\s+/g, " ")}` : `loan:${r.deal_id}`;
    const name = joined ? (deal?.counterparty_name ?? "Former member") : typed;
    const g = groups.get(key) ?? { key, name, joined, loans: 0, openPounds: 0, overdue: 0, nextDue: null, dealIds: [] };
    g.loans += 1;
    g.dealIds.push(r.deal_id);
    if (r.outcome === "outstanding" || r.outcome === "overdue") {
      g.openPounds += r.amount_pounds;
      if (r.outcome === "overdue") g.overdue += 1;
      if (!g.nextDue || r.due_on < g.nextDue) g.nextDue = r.due_on;
    }
    groups.set(key, g);
  }
  return [...groups.values()].sort((a, b) => b.overdue - a.overdue || (a.nextDue ?? "9").localeCompare(b.nextDue ?? "9") || (a.name ?? "~").localeCompare(b.name ?? "~"));
}

/** The UK tax year a date falls in, named by the year it starts: 5 April 2027 is in 2026. */
export function taxYear(date: string): number {
  const year = Number(date.slice(0, 4));
  return date.slice(5) >= "04-06" ? year : year - 1;
}

/** "2026 to 2027 tax year" */
export const taxYearLabel = (start: number) => `${start} to ${start + 1} tax year`;
export const taxYearDates = (start: number) => `${formatDate(`${start}-04-06`)} to ${formatDate(`${start + 1}-04-05`)}`;

export function parseTaxYear(value: unknown, fallback: number): number {
  return typeof value === "string" && /^20\d{2}$/.test(value) ? Number(value) : fallback;
}

export type YearLoan = { dealId: string; title: string; operator: string | null; capital: number; interest: number; payments: LenderReceiptRow[] };

/** Payments received in one tax year, loan by loan. */
export function yearSummary(receipts: readonly LenderReceiptRow[], start: number, about: (dealId: string) => { title: string; operator: string | null }): { loans: YearLoan[]; capital: number; interest: number } {
  const loans = new Map<string, YearLoan>();
  for (const r of [...receipts].filter((x) => taxYear(x.received_on) === start).sort((a, b) => a.received_on.localeCompare(b.received_on))) {
    const loan = loans.get(r.deal_id) ?? { dealId: r.deal_id, ...about(r.deal_id), capital: 0, interest: 0, payments: [] };
    loan.capital += r.capital_pence;
    loan.interest += r.interest_pence;
    loan.payments.push(r);
    loans.set(r.deal_id, loan);
  }
  const list = [...loans.values()].sort((a, b) => a.title.localeCompare(b.title));
  return { loans: list, capital: list.reduce((t, l) => t + l.capital, 0), interest: list.reduce((t, l) => t + l.interest, 0) };
}

/** A cell a spreadsheet will not read as a formula. */
function cell(v: string): string {
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function yearCsv(summary: ReturnType<typeof yearSummary>): string {
  const rows = summary.loans.flatMap((l) => l.payments.map((p) => [formatDate(p.received_on), l.title, l.operator ?? "", (p.capital_pence / 100).toFixed(2), (p.interest_pence / 100).toFixed(2), "Investor's own note, not checked"]));
  return `\uFEFF${[["Date received", "Loan", "Operator", "Capital (£)", "Interest (£)", "Source"], ...rows].map((r) => r.map(cell).join(",")).join("\r\n")}\r\n`;
}
