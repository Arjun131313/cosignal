import { DEVELOPMENTS } from "./developments";
import { OPERATORS, operatorBySlug } from "./operators";
import type { Development, Evidence, ExitRoute, Operator, PropertyType, Region, Security, Stage, Strategy } from "./types";
import { correctSpelling, matchesWords, wordsIn } from "./words";

/* ------------------------------------------------------------------ */
/* Derived figures. Pure functions so pages and tests agree.           */
/* ------------------------------------------------------------------ */

export function totalCost(d: Development): number {
  return d.purchasePrice + d.refurbBudget + d.otherCosts;
}

/** Existing borrowing plus the new funding, as a share of the purchase price. */
export function ltvOnPurchase(d: Development): number {
  return (d.existingBorrowing + d.fundingRequired) / d.purchasePrice;
}

/** All borrowing as a share of the total cost (loan to cost). */
export function loanToCost(d: Development): number {
  return (d.existingBorrowing + d.fundingRequired) / totalCost(d);
}

/** All borrowing as a share of the finished value (loan to GDV). */
export function loanToGdv(d: Development): number {
  return (d.existingBorrowing + d.fundingRequired) / d.gdv;
}

/** The operator's own money as a share of the total cost ("skin in the game"). */
export function operatorShare(d: Development): number {
  return d.operatorContribution / totalCost(d);
}

/* ------------------------------------------------------------------ */
/* Downside analysis: what the exit would release if values fall.      */
/* ------------------------------------------------------------------ */

/** Agent, legal and marketing costs assumed on a sale exit. */
export const SALE_COST_RATE = 0.03;

/** The value falls every listing is tested against. */
export const DOWNSIDE_FALLS = [0, 0.1, 0.2, 0.3] as const;

export type DownsideRow = {
  /** Fall in the finished value, 0.2 = 20%. */
  fall: number;
  finishedValue: number;
  /** What the exit releases: refinance loan at the planned loan to value, or sale price less selling costs. */
  exitProceeds: number;
  /** Borrowing already secured on the property, repaid first. */
  existingBorrowing: number;
  /** Private capital to be repaid (principal only). */
  principal: number;
  /** Positive: left over after repaying all principal. Negative: shortfall on private capital. */
  surplus: number;
};

/** Share of the finished value the exit releases. */
export function exitRate(d: Development): number {
  return d.exit.route === "Refinance" ? d.exit.ltv : 1 - SALE_COST_RATE;
}

/**
 * Proceeds at exit against principal, if the finished value falls by `fall`.
 * Principal only: interest, fees and any delay costs are left out, so the real
 * cushion is smaller than this. Not a forecast.
 */
export function downside(d: Development, fall: number): DownsideRow {
  const finishedValue = Math.round(d.gdv * (1 - fall));
  const exitProceeds = Math.round(finishedValue * exitRate(d));
  return {
    fall,
    finishedValue,
    exitProceeds,
    existingBorrowing: d.existingBorrowing,
    principal: d.fundingRequired,
    surplus: exitProceeds - d.existingBorrowing - d.fundingRequired,
  };
}

export function downsideTable(d: Development): DownsideRow[] {
  return DOWNSIDE_FALLS.map((f) => downside(d, f));
}

/** The fall in finished value at which exit proceeds only just repay all principal. Negative if principal is not covered even at plan. */
export function breakEvenFall(d: Development): number {
  return 1 - (d.existingBorrowing + d.fundingRequired) / (d.gdv * exitRate(d));
}

/** The lowest finished value at which exit proceeds still repay all principal. */
export function breakEvenValue(d: Development): number {
  return Math.round((d.existingBorrowing + d.fundingRequired) / exitRate(d));
}

/** Short label for tight spaces. Always derived from the listing, never typed by hand. */
export function securityShort(s: Development["security"]): string {
  return s === "First legal charge" ? "1st charge" : s === "Second legal charge" ? "2nd charge" : s;
}

export function sumEvidence(r: Record<Evidence, number>): number {
  return r.self + r.both + r.verified;
}

/** Share of loans that reached their due date and were repaid on time (both keys). Null when none are due yet. */
export function onTimeRate(o: Operator): number | null {
  return o.loansDue === 0 ? null : o.repaidOnTime / o.loansDue;
}

export type RepaymentOutcome = "on-time" | "late" | "default";

/** One entry for each loan that reached its due date, so a strip of blocks and the figure beside it always agree. */
export function repaymentCells(o: Operator): RepaymentOutcome[] {
  const late = Math.max(0, o.loansDue - o.repaidOnTime - o.defaults);
  return [...Array<RepaymentOutcome>(o.repaidOnTime).fill("on-time"), ...Array<RepaymentOutcome>(late).fill("late"), ...Array<RepaymentOutcome>(o.defaults).fill("default")];
}

export function averageRating(o: Operator): number | null {
  if (o.reviews.length === 0) return null;
  return o.reviews.reduce((s, r) => s + r.rating, 0) / o.reviews.length;
}

/** Companies House charges that are also recorded on Gablevest. Below 1 means some borrowing is not shown. */
export function disclosureScore(o: Operator): number | null {
  return o.chargesRegistered === 0 ? null : Math.min(1, o.chargesRecorded / o.chargesRegistered);
}

export type VerificationLevel = "All checks passed" | "Most checks passed" | "Checks in progress";

export function verificationLevel(o: Operator): VerificationLevel {
  const passed = o.checks.filter((c) => c.state === "passed").length;
  if (passed === o.checks.length) return "All checks passed";
  if (passed >= o.checks.length - 2) return "Most checks passed";
  return "Checks in progress";
}

export function hasAttention(o: Operator): boolean {
  return o.checks.some((c) => c.state === "attention") || o.disputes.open > 0 || o.defaults > 0;
}

/* ------------------------------------------------------------------ */
/* Postcodes                                                            */
/* ------------------------------------------------------------------ */

const OUTWARD = "[A-Z]{1,2}\\d[A-Z\\d]?";
const DISTRICT_ONLY = new RegExp(`^${OUTWARD}$`);
const TYPING_REST = new RegExp(`^(${OUTWARD})\\s+\\d[A-Z]{0,2}$`);
const FULL_POSTCODE = new RegExp(`^(${OUTWARD})\\d[A-Z]{2}$`);

/**
 * The district in a search such as "NG2", "NG2 4AB" or "ng24ab" (all NG2), or
 * null when it is not a postcode. Listings hold the district only, so a full
 * postcode has to be shortened before it can match.
 */
export function postcodeDistrict(q: string): string | null {
  const s = q.trim().toUpperCase();
  return (s.match(TYPING_REST) ?? s.replace(/\s+/g, "").match(FULL_POSTCODE))?.[1] ?? (DISTRICT_ONLY.test(s) ? s : null);
}

/* ------------------------------------------------------------------ */
/* Filters                                                              */
/* ------------------------------------------------------------------ */

export type RepaymentFilter = "any" | "all-on-time" | "no-defaults";
export type VerificationFilter = "any" | "fully" | "no-flags";

export type Filters = {
  q: string;
  regions: Region[];
  strategies: Strategy[];
  propertyTypes: PropertyType[];
  stages: Stage[];
  security: Security[];
  /** Upper bound on the minimum participation, in pounds. 0 means any. */
  maxMinimum: number;
  /** Longest duration in months. 0 means any. */
  maxDuration: number;
  /** Shortest duration in months. 0 means any. */
  minDuration: number;
  minCompleted: number;
  minYears: number;
  repayment: RepaymentFilter;
  verification: VerificationFilter;
  minRating: number;
  openOnly: boolean;
  /** Most borrowing accepted, as a percentage of the finished value. 0 means any. */
  maxLtgdv: number;
  exits: ExitRoute[];
};

export const EMPTY_FILTERS: Filters = {
  q: "",
  regions: [],
  strategies: [],
  propertyTypes: [],
  stages: [],
  security: [],
  maxMinimum: 0,
  maxDuration: 0,
  minDuration: 0,
  minCompleted: 0,
  minYears: 0,
  repayment: "any",
  verification: "any",
  minRating: 0,
  openOnly: false,
  maxLtgdv: 0,
  exits: [],
};


export function activeFilterCount(f: Filters): number {
  let n = 0;
  if (f.q.trim()) n++;
  n += f.regions.length + f.strategies.length + f.propertyTypes.length + f.stages.length + f.security.length;
  if (f.maxMinimum) n++;
  if (f.maxDuration) n++;
  if (f.minDuration) n++;
  if (f.minCompleted) n++;
  if (f.minYears) n++;
  if (f.repayment !== "any") n++;
  if (f.verification !== "any") n++;
  if (f.minRating) n++;
  if (f.openOnly) n++;
  if (f.maxLtgdv) n++;
  n += f.exits.length;
  return n;
}

function operatorPasses(o: Operator, f: Filters): boolean {
  if (o.completed < f.minCompleted) return false;
  if (o.yearsExperience < f.minYears) return false;
  if (f.repayment === "all-on-time" && (o.lateRepayments > 0 || o.defaults > 0)) return false;
  if (f.repayment === "no-defaults" && o.defaults > 0) return false;
  if (f.verification === "fully" && verificationLevel(o) !== "All checks passed") return false;
  if (f.verification === "no-flags" && hasAttention(o)) return false;
  if (f.minRating) {
    const r = averageRating(o);
    if (r === null || r < f.minRating) return false;
  }
  return true;
}

const has = <T,>(list: T[], v: T) => list.length === 0 || list.includes(v);

/** Everything a typed search looks through. Only what the card or the page itself shows. */
const developmentText = (d: Development, o: Operator) =>
  [d.title, d.place.town, d.place.area, d.place.region, d.place.district, d.strategy, d.propertyType, o.company, o.lead.name].join(" ");

const operatorText = (o: Operator) =>
  [
    o.company,
    o.lead.name,
    o.headline,
    o.base.town,
    o.base.region,
    o.base.district,
    ...o.areas,
    ...o.strategies,
    ...o.propertyTypes,
    ...DEVELOPMENTS.filter((d) => d.operatorSlug === o.slug).flatMap((d) => [d.place.town, d.place.area, d.place.district]),
  ].join(" ");

let known: string[] | null = null;
/** Every word used on either list, so both tabs put the same spelling right. */
function vocabulary(): string[] {
  known ??= Array.from(new Set(wordsIn([...OPERATORS.map(operatorText), ...DEVELOPMENTS.map((d) => developmentText(d, operatorBySlug(d.operatorSlug)!))].join(" "))));
  return known;
}

/** What was really searched for, when a word was misspelt. Null when the search was used as typed. */
export const spellingUsed = (q: string): string | null => (postcodeDistrict(q) ? null : correctSpelling(q, vocabulary()));

/** A whole postcode is shortened to its district, and a misspelt word is put right. */
const readable = (q: string) => postcodeDistrict(q) ?? spellingUsed(q) ?? q;

export function filterDevelopments(f: Filters, list: Development[] = DEVELOPMENTS): Development[] {
  const q = readable(f.q);
  return list.filter((d) => {
    const o = operatorBySlug(d.operatorSlug);
    if (!o) return false;
    if (!matchesWords(q, developmentText(d, o))) return false;
    if (!has(f.regions, d.place.region)) return false;
    if (!has(f.strategies, d.strategy)) return false;
    if (!has(f.propertyTypes, d.propertyType)) return false;
    if (!has(f.stages, d.stage)) return false;
    if (!has(f.security, d.security)) return false;
    if (f.maxMinimum && d.minimumParticipation > f.maxMinimum) return false;
    if (f.maxDuration && d.durationMonths > f.maxDuration) return false;
    if (f.minDuration && d.durationMonths < f.minDuration) return false;
    if (f.openOnly && d.status !== "Seeking capital") return false;
    if (f.maxLtgdv && loanToGdv(d) * 100 > f.maxLtgdv) return false;
    if (!has(f.exits, d.exit.route)) return false;
    return operatorPasses(o, f);
  });
}

export function filterOperators(f: Filters, list: Operator[] = OPERATORS): Operator[] {
  const q = readable(f.q);
  return list.filter((o) => {
    if (!matchesWords(q, operatorText(o))) return false;
    if (f.regions.length && !f.regions.some((r) => o.areas.includes(r) || o.base.region === r)) return false;
    if (f.strategies.length && !f.strategies.some((s) => o.strategies.includes(s))) return false;
    if (f.propertyTypes.length && !f.propertyTypes.some((p) => o.propertyTypes.includes(p))) return false;
    return operatorPasses(o, f);
  });
}

/* ------------------------------------------------------------------ */
/* Sorting                                                              */
/* ------------------------------------------------------------------ */

export const DEVELOPMENT_SORTS = {
  newest: "Newest first",
  "funding-asc": "Smallest funding need",
  "funding-desc": "Largest funding need",
  "duration-asc": "Shortest duration",
  "ltgdv-asc": "Lowest loan to GDV",
} as const;
export type DevelopmentSort = keyof typeof DEVELOPMENT_SORTS;

export const OPERATOR_SORTS = {
  "track-record": "Most confirmed by both",
  experience: "Most experience",
  completed: "Most completed",
  rating: "Highest rated",
  joined: "Recently joined",
} as const;
export type OperatorSort = keyof typeof OPERATOR_SORTS;

export function sortDevelopments(list: Development[], sort: DevelopmentSort): Development[] {
  const out = [...list];
  const by: Record<DevelopmentSort, (a: Development, b: Development) => number> = {
    newest: (a, b) => b.listed.localeCompare(a.listed),
    "funding-asc": (a, b) => a.fundingRequired - b.fundingRequired,
    "funding-desc": (a, b) => b.fundingRequired - a.fundingRequired,
    "duration-asc": (a, b) => a.durationMonths - b.durationMonths,
    "ltgdv-asc": (a, b) => loanToGdv(a) - loanToGdv(b),
  };
  return out.sort(by[sort]);
}

export function sortOperators(list: Operator[], sort: OperatorSort): Operator[] {
  const out = [...list];
  const by: Record<OperatorSort, (a: Operator, b: Operator) => number> = {
    "track-record": (a, b) => b.repaid.both + b.repaid.verified - (a.repaid.both + a.repaid.verified),
    experience: (a, b) => b.yearsExperience - a.yearsExperience,
    completed: (a, b) => b.completed - a.completed,
    rating: (a, b) => (averageRating(b) ?? 0) - (averageRating(a) ?? 0),
    joined: (a, b) => b.memberSince.localeCompare(a.memberSince),
  };
  return out.sort(by[sort]);
}

/* ------------------------------------------------------------------ */
/* Formatting helpers specific to the marketplace                       */
/* ------------------------------------------------------------------ */

/** £1.2m, £850k, £40k. Compact amounts for cards and charts. */
export function compactPounds(n: number): string {
  if (n >= 1_000_000) return `£${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1).replace(/\.0$/, "")}m`;
  if (n >= 1_000) return `£${Math.round(n / 1_000)}k`;
  return `£${n}`;
}

export function percent(n: number, digits = 0): string {
  return `${(n * 100).toFixed(digits)}%`;
}

/** A loan as a share of a value or cost, to one decimal place. Rounded up, so 60.19% never reads as 60%. */
export function ratioPercent(n: number): string {
  return `${(Math.ceil(n * 1000 - 1e-9) / 10).toFixed(1)}%`;
}

/** "Sneinton, Nottingham", without saying the same name twice ("Hove", not "Hove, Hove"). */
export function placeLabel(p: { area: string; town: string; region: string }, withRegion = false): string {
  return Array.from(new Set(withRegion ? [p.area, p.town, p.region] : [p.area, p.town])).join(", ");
}
