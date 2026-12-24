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
  /** Marketplace listing this loan funded, when it is listed. */
  developmentSlug?: string;
  /** Anonymised lender label. Lenders are never named on a public profile. */
  lender: string;
  started: string; // YYYY-MM-DD
  due: string; // YYYY-MM-DD
  amountPounds: number;
  /** Paid over so far, when the loan is being drawn in stages. Left out when all of it has been. */
  receivedPounds?: number;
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
  projectsBeforeJoining: 3,
};

/**
 * Fernhollow's whole loan book: the ONE source for every Fernhollow figure on
 * the site (marketplace profile, shared track record, operator dashboard and
 * the Sneinton and Beeston listings). Change a loan here and every page moves.
 */
export const EXAMPLE_LOANS: ExampleLoan[] = [
  { ref: "L01", project: "Four-bed HMO, Lenton", lender: "Lender A", started: "2019-04-01", due: "2020-04-01", amountPounds: 70000, repaidPounds: 70000, outcome: "repaid_on_time", basis: "verified" },
  { ref: "L02", project: "Five-bed HMO, Radford", lender: "Lender B", started: "2020-02-03", due: "2021-02-03", amountPounds: 95000, repaidPounds: 95000, outcome: "repaid_on_time", basis: "self_reported" },
  { ref: "L03", project: "Six-bed HMO, Sneinton Dale", lender: "Lender A", started: "2021-03-15", due: "2022-03-15", amountPounds: 120000, repaidPounds: 120000, outcome: "repaid_on_time", basis: "verified" },
  { ref: "L04", project: "Six-bed HMO, Sneinton Dale", lender: "Lender C", started: "2021-03-15", due: "2022-03-15", amountPounds: 60000, repaidPounds: 60000, outcome: "repaid_on_time", basis: "both" },
  { ref: "L05", project: "Terrace refurbishment, Carlton", lender: "Lender D", started: "2022-05-09", due: "2023-05-09", amountPounds: 85000, repaidPounds: 85000, outcome: "repaid_on_time", basis: "verified" },
  { ref: "L06", project: "Five-bed HMO, Forest Fields", lender: "Lender B", started: "2022-09-12", due: "2023-09-12", amountPounds: 110000, repaidPounds: 110000, outcome: "repaid_on_time", basis: "both" },
  { ref: "L07", project: "Six-bed HMO, Basford", lender: "Lender E", started: "2023-03-20", due: "2024-03-20", amountPounds: 130000, repaidPounds: 130000, outcome: "repaid_on_time", basis: "both", review: 4 },
  { ref: "L08", project: "Six-bed HMO, Basford", lender: "Lender A", started: "2023-03-20", due: "2024-03-20", amountPounds: 90000, repaidPounds: 90000, outcome: "repaid_on_time", basis: "verified" },
  { ref: "L09", project: "Two flats above a shop, Beeston", lender: "Lender F", started: "2023-08-07", due: "2024-08-07", amountPounds: 75000, repaidPounds: 75000, outcome: "repaid_on_time", basis: "self_reported" },
  { ref: "L10", project: "Seven-bed HMO, Arboretum", lender: "Lender C", started: "2024-02-12", due: "2025-02-12", amountPounds: 150000, repaidPounds: 150000, outcome: "repaid_on_time", basis: "verified", review: 5 },
  { ref: "L11", project: "Four-bed HMO, Bulwell", lender: "Lender G", started: "2024-10-20", due: "2025-10-20", amountPounds: 80000, repaidPounds: 80000, outcome: "repaid_late", monthsLate: 1, basis: "both", review: 3 },
  { ref: "L12", project: "Semi-detached refurbishment, Mapperley", lender: "Lender H", started: "2025-01-13", due: "2026-01-13", amountPounds: 65000, repaidPounds: 65000, outcome: "repaid_on_time", basis: "both" },
  { ref: "L13", project: "Five-bed HMO near the university, Beeston", developmentSlug: "beeston-five-bed-hmo", lender: "Lender C", started: "2025-07-10", due: "2026-06-26", amountPounds: 90000, repaidPounds: 90000, outcome: "repaid_on_time", basis: "both", review: 5 },
  { ref: "L14", project: "Five-bed HMO near the university, Beeston", developmentSlug: "beeston-five-bed-hmo", lender: "Lender E", started: "2025-07-10", due: "2026-06-26", amountPounds: 70000, repaidPounds: 70000, outcome: "repaid_on_time", basis: "both", review: 4 },
  { ref: "L15", project: "Five-bed HMO near the university, Beeston", developmentSlug: "beeston-five-bed-hmo", lender: "Lender L", started: "2025-07-10", due: "2026-06-26", amountPounds: 20000, repaidPounds: 20000, outcome: "repaid_on_time", basis: "both" },
  { ref: "L16", project: "Five-bed HMO near the university, Beeston", developmentSlug: "beeston-five-bed-hmo", lender: "Lender B", started: "2025-07-10", due: "2026-06-26", amountPounds: 110000, repaidPounds: 110000, outcome: "repaid_on_time", basis: "verified" },
  { ref: "L17", project: "Five-bed HMO, Lenton Abbey", lender: "Lender A", started: "2026-03-02", due: "2027-03-31", amountPounds: 140000, repaidPounds: 0, outcome: "outstanding", basis: "both" },
  { ref: "L18", project: "Five-bed HMO, Lenton Abbey", lender: "Lender J", started: "2026-03-02", due: "2027-03-31", amountPounds: 90000, repaidPounds: 0, outcome: "outstanding", basis: "both" },
  { ref: "L19", project: "Terrace refurbishment, Hucknall", lender: "Lender K", started: "2026-07-15", due: "2027-06-30", amountPounds: 110000, repaidPounds: 0, outcome: "outstanding", basis: "self_reported" },
  { ref: "L20", project: "Seven-bed HMO conversion, Sneinton", developmentSlug: "sneinton-seven-bed-hmo", lender: "Lender L", started: "2026-08-14", due: "2027-07-30", amountPounds: 40000, repaidPounds: 0, outcome: "outstanding", basis: "both" },
  { ref: "L21", project: "Seven-bed HMO conversion, Sneinton", developmentSlug: "sneinton-seven-bed-hmo", lender: "Lender A", started: "2026-08-14", due: "2027-07-30", amountPounds: 60000, repaidPounds: 0, outcome: "outstanding", basis: "both" },
  { ref: "L22", project: "Seven-bed HMO conversion, Sneinton", developmentSlug: "sneinton-seven-bed-hmo", lender: "Lender H", started: "2026-08-14", due: "2027-07-30", amountPounds: 50000, repaidPounds: 0, outcome: "outstanding", basis: "both" },
];

export const BASIS_LABELS: Record<Basis, { label: string; help: string }> = {
  self_reported: { label: "Self-reported", help: "Entered by the operator only, the two sides recorded different terms or have not both confirmed the funds were transferred, or our staff are reviewing the loan. It does not count as confirmed by both." },
  both: { label: "Confirmed by both", help: "The investor joined the record here and recorded the same terms, and both sides confirmed the funds were transferred." },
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
  if (self > 0) gaps.push(`${self} of ${loans.length} loans were entered by the operator only. Their investors have not confirmed them.`);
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
