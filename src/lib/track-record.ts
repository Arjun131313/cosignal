import type { MyTrackRecordRow, SharedTrackRecordRow } from "./database.types";
import type { ExampleLoan } from "./demo-data";

/**
 * Turns the database's track record rows into the shape the track record
 * components draw. The database decides every figure (see
 * supabase/migrations/20261218000004_track_record.sql); this only relabels.
 */

const MONTH = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

/** "March 2026" from "2026-03-01" */
export function monthLabel(date: string): string {
  return MONTH.format(new Date(`${date.slice(0, 10)}T12:00:00Z`));
}

function repaid(outcome: MyTrackRecordRow["outcome"]): boolean {
  return outcome === "repaid_on_time" || outcome === "repaid_late" || outcome === "repaid";
}

function lender(ref: number | null, i: number): string {
  // Only used to count repeat lenders on the operator's own record. Never displayed.
  return ref === null ? `Self-reported ${i}` : `Lender ${ref}`;
}

/** The operator's own view: their titles and exact figures. */
export function loansFromOwnRecord(rows: readonly MyTrackRecordRow[]): ExampleLoan[] {
  return rows.map((r, i) => ({
    ref: r.deal_id,
    project: r.title,
    lender: lender(r.lender_ref, i),
    started: r.start_on,
    due: r.due_on,
    amountPounds: r.amount_pounds,
    repaidPounds: repaid(r.outcome) ? r.amount_pounds : 0,
    outcome: r.outcome,
    basis: r.basis,
  }));
}

/**
 * What another member sees through a link: no titles, rounded amounts, month
 * dates, and no lender on any loan. Repeat lenders come as a total
 * (sharedTotals), so every loan gets its own placeholder here.
 */
export function loansFromShared(rows: readonly SharedTrackRecordRow[]): ExampleLoan[] {
  return rows.map((r, i) => ({
    ref: `loan-${i + 1}`,
    project: `Loan started ${monthLabel(r.start_month)}`,
    lender: `Loan ${i + 1}`,
    started: r.start_month,
    due: r.due_month,
    amountPounds: r.amount_pounds,
    repaidPounds: repaid(r.outcome) ? r.amount_pounds : 0,
    outcome: r.outcome,
    basis: r.basis,
  }));
}

const toMonth = (date: string) => `${date.slice(0, 7)}-01`;

/** The operator's own rows, rounded the way the database rounds a shared record, so a printed copy shows no more than a link. */
export function sharedFromOwn(rows: readonly MyTrackRecordRow[]): SharedTrackRecordRow[] {
  const lenders = new Map<number, { all: number; both: number }>();
  for (const r of rows) {
    if (r.lender_ref === null) continue;
    const n = lenders.get(r.lender_ref) ?? { all: 0, both: 0 };
    lenders.set(r.lender_ref, { all: n.all + 1, both: n.both + (r.basis === "both" ? 1 : 0) });
  }
  const counts = [...lenders.values()];
  return [...rows]
    .sort((a, b) => b.start_on.localeCompare(a.start_on))
    .map((r) => ({
      operator_id: "",
      basis: r.basis,
      amount_pounds: Math.max(5000, Math.round(r.amount_pounds / 5000) * 5000),
      start_month: toMonth(r.start_on),
      due_month: toMonth(r.due_on),
      outcome: r.outcome,
      delay_reported: r.delay_reported,
      disputed: r.disputed,
      dispute_settled: r.dispute_settled,
      repeat_lenders: counts.filter((c) => c.all > 1).length,
      repeat_lenders_confirmed: counts.filter((c) => c.both > 1).length,
      terms_differ: rows.filter((x) => x.terms_match === false).length,
    }));
}

/** Totals the database sends with a shared record (the same on every row). */
export function sharedTotals(rows: readonly SharedTrackRecordRow[]) {
  const first = rows[0];
  return {
    repeatLenders: { all: first?.repeat_lenders ?? 0, confirmed: first?.repeat_lenders_confirmed ?? 0 },
    termsDiffer: first?.terms_differ ?? 0,
  };
}

type GapInput = Pick<MyTrackRecordRow, "basis" | "disputed" | "dispute_settled" | "delay_reported"> & { terms_match?: boolean | null };

/**
 * Plain-English gaps for a real record. Always ends with the "unrecorded loans"
 * caveat. Shared records pass termsDiffer as a total, because they do not say
 * which loan it is.
 */
export function recordGaps(rows: readonly GapInput[], termsDiffer?: number): string[] {
  const gaps: string[] = [];
  const n = rows.length;
  const self = rows.filter((r) => r.basis === "self_reported").length;
  const differ = termsDiffer ?? rows.filter((r) => r.terms_match === false).length;
  const disputed = rows.filter((r) => r.disputed).length;
  const settled = rows.filter((r) => r.dispute_settled).length;
  const delayed = rows.filter((r) => r.delay_reported).length;
  const of = (k: number) => `${k} of ${n} ${n === 1 ? "loan" : "loans"}`;
  if (self) gaps.push(`${of(self)} ${self === 1 ? "counts" : "count"} as self-reported: no investor has joined, the two sides recorded different terms or have not both confirmed the funds were transferred, or a staff review is not finished.`);
  if (differ) gaps.push(`On ${of(differ)}, the operator and the investor recorded different terms. The operator's figures are shown and these loans count as self-reported.`);
  if (disputed) gaps.push(`${of(disputed)} ${disputed === 1 ? "has" : "have"} a step that one side currently disputes.`);
  if (settled) gaps.push(`${of(settled)} had a step that was disputed and later settled. That stays on the record for good.`);
  if (delayed) gaps.push(`A delay was reported on ${of(delayed)}. Delays stay on the record for good.`);
  gaps.push("Loans the operator chose not to record cannot appear. A record shows what was recorded, not everything that happened.");
  return gaps;
}

/** Tokens are 32 hex characters. Anything else is rejected before reaching the database. */
export function isShareToken(token: string): boolean {
  return /^[0-9a-f]{32}$/i.test(token);
}
