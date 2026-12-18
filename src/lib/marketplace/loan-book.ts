import { EXAMPLE_LOANS, type Basis, type ExampleLoan } from "../demo-data";
import type { Evidence, YearPoint } from "./types";

/**
 * One loan book, many pages. Every Fernhollow figure (marketplace profile,
 * shared track record, operator dashboard, Sneinton and Beeston listings) is
 * worked out here from EXAMPLE_LOANS, so the pages can never disagree.
 */

const EVIDENCE: Record<Basis, Evidence> = { self_reported: "self", both: "both", verified: "verified" };

export const FERNHOLLOW_LOANS: readonly ExampleLoan[] = EXAMPLE_LOANS;

export type LoanBookSummary = {
  raised: Record<Evidence, number>;
  repaid: Record<Evidence, number>;
  outstanding: number;
  /** Loans that reached their due date, counted only where both sides confirmed them. */
  loansDue: number;
  repaidOnTime: number;
  lateRepayments: number;
  defaults: number;
  repeatInvestors: number;
  totalInvestors: number;
  history: YearPoint[];
};

export function summariseLoanBook(loans: readonly ExampleLoan[]): LoanBookSummary {
  const raised: Record<Evidence, number> = { self: 0, both: 0, verified: 0 };
  const repaid: Record<Evidence, number> = { self: 0, both: 0, verified: 0 };
  const lenders = new Map<string, number>();
  const years = new Map<number, YearPoint>();
  const year = (y: number) => years.get(y) ?? years.set(y, { year: y, raised: 0, repaid: 0 }).get(y)!;

  for (const l of loans) {
    raised[EVIDENCE[l.basis]] += l.amountPounds;
    repaid[EVIDENCE[l.basis]] += l.repaidPounds;
    lenders.set(l.lender, (lenders.get(l.lender) ?? 0) + 1);
    year(Number(l.started.slice(0, 4))).raised += l.amountPounds;
    if (l.repaidPounds > 0) year(Number(l.due.slice(0, 4))).repaid += l.repaidPounds;
  }

  const confirmedDue = loans.filter((l) => l.basis !== "self_reported" && l.outcome !== "outstanding");
  const outstanding = loans.reduce((s, l) => s + l.amountPounds - l.repaidPounds, 0);
  const first = Math.min(...years.keys());
  const last = Math.max(...years.keys());
  const history: YearPoint[] = [];
  for (let y = first; y <= last; y++) history.push(years.get(y) ?? { year: y, raised: 0, repaid: 0 });

  return {
    raised,
    repaid,
    outstanding,
    loansDue: confirmedDue.length,
    repaidOnTime: confirmedDue.filter((l) => l.outcome === "repaid_on_time").length,
    lateRepayments: loans.filter((l) => l.outcome === "repaid_late").length,
    defaults: loans.filter((l) => l.outcome === "defaulted").length,
    repeatInvestors: [...lenders.values()].filter((n) => n > 1).length,
    totalInvestors: lenders.size,
    history,
  };
}

export const FERNHOLLOW_SUMMARY = summariseLoanBook(FERNHOLLOW_LOANS);

/** Fewest investors before a count is shown: with one or two, the total would give away an individual's amount. */
export const MIN_INVESTORS_SHOWN = 3;

/**
 * Capital recorded on a listing so far, from the loan book. Only loans both
 * sides confirmed (or verified) count, so the "confirmed by both sides" label
 * is always true. The investor count is null below MIN_INVESTORS_SHOWN.
 */
export function committedOn(developmentSlug: string, loans: readonly ExampleLoan[] = FERNHOLLOW_LOANS): { amount: number; investors: number | null } {
  const on = loans.filter((l) => l.developmentSlug === developmentSlug && l.outcome === "outstanding" && l.basis !== "self_reported");
  const n = new Set(on.map((l) => l.lender)).size;
  return { amount: on.reduce((s, l) => s + l.amountPounds, 0), investors: n >= MIN_INVESTORS_SHOWN ? n : null };
}

/** "Lender A" in the shared track record is "Investor A" on the dashboards. */
export function investorLabel(lender: string): string {
  return lender.replace(/^Lender /, "Investor ");
}
