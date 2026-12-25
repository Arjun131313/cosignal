import { EXAMPLE_LOANS, type Basis, type ExampleLoan } from "../demo-data";
import type { Development, Evidence, YearPoint } from "./types";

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

  const confirmedDue = loans.filter(confirmedAndDue);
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

/** The same tests summariseLoanBook uses, so each list has as many loans as the headline says. */
export const LOAN_VIEWS = {
  due: { label: "Reached their due date", keep: (l: ExampleLoan) => confirmedAndDue(l), explain: "Loans both sides confirmed that have reached their due date. This is the second number in the on-time figure." },
  onTime: { label: "Repaid on time", keep: (l: ExampleLoan) => confirmedAndDue(l) && l.outcome === "repaid_on_time", explain: "Both sides confirmed the loan, and that it was repaid by the date first agreed." },
  late: { label: "Repaid late", keep: (l: ExampleLoan) => l.outcome === "repaid_late", explain: "Repaid after the date first agreed. These stay on the record for good." },
  outstanding: { label: "Not due yet", keep: (l: ExampleLoan) => l.outcome === "outstanding", explain: "Still being used. Nobody knows yet how these will end." },
  self: { label: "Self-reported", keep: (l: ExampleLoan) => l.basis === "self_reported", explain: "Only the operator entered these. They never count towards the on-time figure." },
} as const;
export type LoanView = keyof typeof LOAN_VIEWS;

function confirmedAndDue(l: ExampleLoan) {
  return l.basis !== "self_reported" && l.outcome !== "outstanding";
}

/** Fewest investors before a count is shown: with one or two, the total would give away an individual's amount. */
export const MIN_INVESTORS_SHOWN = 3;

/**
 * One listing's money, with each stage kept apart so a loan agreed, a loan
 * paid over and a loan still wanted are never read as the same thing.
 */
export type FundingLedger = {
  requirement: number;
  /** Loans both sides confirmed on this listing. */
  confirmed: number;
  /** The part of `confirmed` both sides say the operator has received. */
  received: number;
  undrawn: number;
  repaid: number;
  /** Capital received and not yet repaid. */
  outstanding: number;
  /** Null when the listing is no longer asking, or we cannot say. */
  stillSought: number | null;
  investors: number | null;
  /** False when no loan on this listing is recorded here, so everything but the requirement is unknown. */
  recorded: boolean;
};

/**
 * Loans count towards the requirement because each one is recorded against
 * this listing (`developmentSlug`), not merely against the same operator.
 */
export function fundingLedger(d: Pick<Development, "slug" | "status" | "fundingRequired">, loans: readonly ExampleLoan[] = FERNHOLLOW_LOANS): FundingLedger {
  const on = loans.filter((l) => l.developmentSlug === d.slug && l.basis !== "self_reported");
  const add = (get: (l: ExampleLoan) => number) => on.reduce((s, l) => s + get(l), 0);
  const confirmed = add((l) => l.amountPounds);
  const received = add((l) => l.receivedPounds ?? l.amountPounds);
  const repaid = add((l) => l.repaidPounds);
  const investors = new Set(on.map((l) => l.lender)).size;
  return {
    requirement: d.fundingRequired,
    confirmed,
    received,
    undrawn: confirmed - received,
    repaid,
    outstanding: received - repaid,
    stillSought: d.status === "Seeking capital" ? Math.max(0, d.fundingRequired - confirmed) : null,
    investors: investors >= MIN_INVESTORS_SHOWN ? investors : null,
    recorded: on.length > 0,
  };
}

/** "Lender A" in the shared track record is "Investor A" on the dashboards. */
export function investorLabel(lender: string): string {
  return lender.replace(/^Lender /, "Investor ");
}
