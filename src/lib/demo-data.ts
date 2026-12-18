/**
 * Fictional example data for the public demo, the sample operator profile and
 * the dashboard previews. Nothing here is a real person, company or loan.
 * Company numbers use the ZZ prefix, which Companies House does not issue.
 *
 * Every loan says how we know about it ("basis"), because a track record is
 * only as good as its weakest source:
 *   - self_reported: the operator entered it; the lender never confirmed it.
 *   - both: operator and lender each confirmed it here (two keys).
 *   - verified: both confirmed AND a document was checked by staff (planned).
 */

export type Basis = "self_reported" | "both" | "verified";
/** "repaid": both confirmed the repayment, but not that it was on time (confirmed after the due date, or terms differ). */
export type LoanOutcome = "repaid_on_time" | "repaid_late" | "repaid" | "outstanding" | "overdue" | "defaulted";

export type ExampleLoan = {
  ref: string;
  project: string;
  /** Anonymised lender label. Lenders are never named on a public profile. */
  lender: string;
  started: string; // YYYY-MM-DD
  due: string; // YYYY-MM-DD
  amountPounds: number;
  repaidPounds: number;
  outcome: LoanOutcome;
  basis: Basis;
  /** Months late, for repaid_late. */
  monthsLate?: number;
  /** Review the lender left, 1 to 5, if any. */
  review?: number;
};

export const EXAMPLE_OPERATOR = {
  name: "Fernhollow Homes Ltd",
  companyNumber: "ZZ000042",
  focus: "HMO conversions and small refurbishments",
  region: "East Midlands",
  memberSince: "2023-01-11",
  /** Projects the operator says it completed before joining, with no loan recorded here. */
  projectsBeforeJoining: 4,
};

export const EXAMPLE_LOANS: ExampleLoan[] = [
  { ref: "L01", project: "Four-bed HMO", lender: "Lender A", started: "2023-03-01", due: "2024-03-01", amountPounds: 60000, repaidPounds: 60000, outcome: "repaid_on_time", basis: "self_reported" },
  { ref: "L02", project: "Two flats above a shop", lender: "Lender B", started: "2023-06-15", due: "2024-06-15", amountPounds: 85000, repaidPounds: 85000, outcome: "repaid_on_time", basis: "self_reported" },
  { ref: "L03", project: "Six-bed HMO", lender: "Lender A", started: "2024-01-10", due: "2025-01-10", amountPounds: 120000, repaidPounds: 120000, outcome: "repaid_on_time", basis: "both", review: 5 },
  { ref: "L04", project: "Terrace refurbishment", lender: "Lender C", started: "2024-04-02", due: "2025-04-02", amountPounds: 45000, repaidPounds: 45000, outcome: "repaid_on_time", basis: "verified", review: 5 },
  { ref: "L05", project: "Five-bed HMO", lender: "Lender D", started: "2024-07-20", due: "2025-07-20", amountPounds: 95000, repaidPounds: 95000, outcome: "repaid_late", monthsLate: 2, basis: "both", review: 4 },
  { ref: "L06", project: "Office to three flats", lender: "Lender A", started: "2024-10-01", due: "2025-10-01", amountPounds: 150000, repaidPounds: 150000, outcome: "repaid_on_time", basis: "verified", review: 5 },
  { ref: "L07", project: "Semi-detached refurbishment", lender: "Lender E", started: "2025-02-14", due: "2026-02-14", amountPounds: 55000, repaidPounds: 55000, outcome: "repaid_on_time", basis: "both", review: 5 },
  { ref: "L08", project: "Seven-bed HMO", lender: "Lender B", started: "2025-05-01", due: "2026-05-01", amountPounds: 140000, repaidPounds: 140000, outcome: "repaid_on_time", basis: "both", review: 5 },
  { ref: "L09", project: "Bungalow extension", lender: "Lender F", started: "2025-09-09", due: "2026-09-09", amountPounds: 40000, repaidPounds: 40000, outcome: "repaid_on_time", basis: "both", review: 4 },
  { ref: "L10", project: "Four flats", lender: "Lender A", started: "2026-01-15", due: "2027-04-15", amountPounds: 160000, repaidPounds: 0, outcome: "outstanding", basis: "both" },
  { ref: "L11", project: "Six-bed HMO extension", lender: "Lender G", started: "2026-06-01", due: "2027-06-01", amountPounds: 110000, repaidPounds: 0, outcome: "outstanding", basis: "both" },
  { ref: "L12", project: "Corner shop conversion", lender: "Lender C", started: "2026-09-20", due: "2027-09-20", amountPounds: 75000, repaidPounds: 0, outcome: "outstanding", basis: "self_reported" },
];

export const BASIS_LABELS: Record<Basis, { label: string; help: string }> = {
  self_reported: { label: "Self-reported", help: "Entered by the operator only, the lender recorded different terms, or our staff are reviewing the loan. It is not counted as confirmed by the lender." },
  both: { label: "Confirmed by both", help: "The lender joined the record here and recorded the same terms as the operator." },
  verified: { label: "Confirmed and document checked", help: "Planned: confirmed by both, and staff checked a supporting document. Not an audit." },
};

/** One fill per basis for charts and tags. Confirmed facts are green; self-reported is grey. */
export const BASIS_FILL: Record<Basis, string> = {
  verified: "var(--color-signal-700)",
  both: "var(--color-signal-400)",
  self_reported: "var(--color-ink-400)",
};

export type TrackRecord = {
  loans: number;
  byBasis: Record<Basis, number>;
  borrowedPounds: number;
  repaidPounds: number;
  outstandingPounds: number;
  /** Loans whose due date has passed or that have been repaid. */
  closed: number;
  onTime: number;
  late: number;
  /** Past the due date with repayment not confirmed by both. */
  overdue: number;
  defaulted: number;
  repeatLenders: number;
  reviews: number;
  averageReview: number | null;
};

export function trackRecord(loans: readonly ExampleLoan[], only?: readonly Basis[]): TrackRecord {
  const set = only ? loans.filter((l) => only.includes(l.basis)) : loans;
  const byBasis: Record<Basis, number> = { self_reported: 0, both: 0, verified: 0 };
  const lenderCount = new Map<string, number>();
  let reviewSum = 0;
  let reviews = 0;
  for (const l of set) {
    byBasis[l.basis] += 1;
    lenderCount.set(l.lender, (lenderCount.get(l.lender) ?? 0) + 1);
    if (l.review !== undefined) {
      reviewSum += l.review;
      reviews += 1;
    }
  }
  const borrowedPounds = set.reduce((s, l) => s + l.amountPounds, 0);
  const repaidPounds = set.reduce((s, l) => s + l.repaidPounds, 0);
  const onTime = set.filter((l) => l.outcome === "repaid_on_time").length;
  const late = set.filter((l) => l.outcome === "repaid_late").length;
  const repaidOther = set.filter((l) => l.outcome === "repaid").length;
  const defaulted = set.filter((l) => l.outcome === "defaulted").length;
  const overdue = set.filter((l) => l.outcome === "overdue").length;
  return {
    loans: set.length,
    byBasis,
    borrowedPounds,
    repaidPounds,
    outstandingPounds: borrowedPounds - repaidPounds,
    // Every loan that has reached its due date, including past-due ones, so
    // "repaid on time, x of y" never leaves out a loan that is late.
    closed: onTime + late + repaidOther + defaulted + overdue,
    onTime,
    late,
    overdue,
    defaulted,
    repeatLenders: [...lenderCount.values()].filter((n) => n > 1).length,
    reviews,
    averageReview: reviews ? Math.round((reviewSum / reviews) * 10) / 10 : null,
  };
}

/**
 * Plain-English gaps a reader must know about. A profile must never let an
 * operator present a selection of good loans as their whole history.
 */
export function reportingGaps(loans: readonly ExampleLoan[], projectsBeforeJoining: number): string[] {
  const gaps: string[] = [];
  const self = loans.filter((l) => l.basis === "self_reported").length;
  if (self > 0) gaps.push(`${self} of ${loans.length} loans were entered by the operator only. Their lenders have not confirmed them.`);
  if (projectsBeforeJoining > 0) {
    gaps.push(`The operator says it completed ${projectsBeforeJoining} projects before joining. No loans for those are recorded here, so we cannot say how they were funded or repaid.`);
  }
  gaps.push("Loans the operator chose not to record cannot appear. A record shows what was recorded, not everything that happened.");
  return gaps;
}

/** Capital repaid per calendar year, split by basis, for the chart. */
export function repaidByYear(loans: readonly ExampleLoan[]): { year: string; self_reported: number; both: number; verified: number }[] {
  const years = new Map<string, { self_reported: number; both: number; verified: number }>();
  for (const l of loans) {
    if (l.repaidPounds === 0) continue;
    const y = l.due.slice(0, 4);
    const row = years.get(y) ?? { self_reported: 0, both: 0, verified: 0 };
    row[l.basis] += l.repaidPounds;
    years.set(y, row);
  }
  return [...years.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([year, r]) => ({ year, ...r }));
}

/** Outstanding loans in due-date order, for the maturity calendar. */
export function maturities(loans: readonly ExampleLoan[]): ExampleLoan[] {
  return loans.filter((l) => l.outcome === "outstanding").sort((a, b) => a.due.localeCompare(b.due));
}

/** The example figures are stated as at this date. */
export const EXAMPLE_AS_OF = "2026-12-01";

export const OUTCOME_LABELS: Record<LoanOutcome, string> = {
  repaid_on_time: "Repaid on time",
  repaid_late: "Repaid late",
  repaid: "Repaid, timing not confirmed",
  outstanding: "Not yet due",
  overdue: "Past due, repayment not confirmed",
  defaulted: "Defaulted",
};

/** Whole months from one plain date to another (negative if already past). */
export function monthsBetween(from: string, to: string): number {
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  return (ty - fy) * 12 + (tm - fm) - (td < fd ? 1 : 0);
}
