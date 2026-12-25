import { SALE_COST_RATE, exitRate } from "./filters";
import type { Development } from "./types";

/**
 * Interactive "what if" analysis for one development. Everything is
 * arithmetic on the listing's self-reported figures and the visitor's own
 * assumptions. It is not a forecast, a valuation or advice, and it never
 * shows a return. Listings never carry an interest rate: the visitor types
 * the one they are considering, and it starts at nothing.
 */

export type Assumptions = {
  /** Fall in the finished value, 0.2 = 20%. */
  valueFall: number;
  /** Extra build cost as a share of the refurbishment budget, assumed to be borrowed and repaid from the exit. */
  costOverrun: number;
  /** Months beyond the planned term. Interest keeps running. */
  delayMonths: number;
  /** The visitor's own annual rate on private capital, rolled up to the exit. 0 leaves interest out. */
  interestRate: number;
  /** Refinance exits only: share of the finished value a new lender would lend. */
  refinanceLtv: number;
  /** Sale exits only: agent, legal and other selling costs as a share of the price. */
  saleCost: number;
  /** Refinance exits only: monthly rent the visitor expects. 0 leaves the rent test undone. */
  monthlyRent: number;
  /** Refinance exits only: the annual rate the visitor expects the new lender to test against. 0 leaves the rent test undone. */
  refinanceRate: number;
  /** Refinance exits only: rent a new lender wants for each £1 of interest, 1.25 = 125%. 0 leaves the rent test undone. */
  requiredCover: number;
};

/** A starting point some buy-to-let lenders use. Criteria vary by lender, borrower and product, so the visitor can change it. */
export const STARTING_COVER = 1.25;

export function defaultAssumptions(d: Development): Assumptions {
  return {
    valueFall: 0,
    costOverrun: 0,
    delayMonths: 0,
    interestRate: 0,
    refinanceLtv: d.exit.route === "Refinance" ? d.exit.ltv : 0.75,
    saleCost: SALE_COST_RATE,
    monthlyRent: 0,
    refinanceRate: 0,
    requiredCover: STARTING_COVER,
  };
}

/**
 * What a new lender might lend against the rent: the largest loan whose
 * interest, at the test rate, the rent covers by the required multiple.
 * Null when any input is missing: unknown is not the same as enough.
 */
export function rentalCapacity(monthlyRent: number, testRate: number, requiredCover: number): number | null {
  if (!(monthlyRent > 0 && testRate > 0 && requiredCover > 0)) return null;
  return Math.round((monthlyRent * 12) / (testRate * requiredCover));
}

export type Sensitivity = {
  finishedValue: number;
  /** What the exit raises. For a refinance, the lower of the value and rent limits once both are known. */
  exitProceeds: number;
  /** Finished value times loan to value (refinance), or the price less selling costs (sale). */
  valueCapacity: number;
  /** Refinance only: the most the rent supports. Null means not tested. */
  rentCapacity: number | null;
  /** Which limit sets the refinance. "untested" means only the value has been looked at. */
  limitedBy: "value" | "rent" | "untested" | "sale";
  /** Private capital the exit would not repay, before any interest. */
  principalShortfall: number;
  months: number;
  interestOwed: number;
  overrunCost: number;
  existingBorrowing: number;
  principal: number;
  /** Everything that must be repaid at the exit, in order: existing borrowing, overrun borrowing, then private capital with interest. */
  owedAtExit: number;
  /** Positive: left over after everyone is repaid. Negative: the shortfall. */
  surplus: number;
  /** Share of private capital plus interest the exit would repay, 0 to 1. */
  privateCapitalRecovered: number;
  /** The lowest finished value at which everything owed is still repaid. Null when the rent limits the loan below that, so no value is high enough. */
  breakEvenValue: number | null;
  /** How far the planned value can fall before that happens. Negative means it is short even at the planned value. Null as above. */
  breakEvenFall: number | null;
  /** Refinance only: the monthly rent a lender would need to see to lend everything owed. Null when not tested. */
  breakEvenRent: number | null;
  /** Refinance only, when rent and a test rate are entered: annual rent divided by annual interest on the loan the value alone would allow. */
  interestCover: number | null;
};

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(n) ? n : lo));

/** Keeps every assumption inside a sensible range, so a typo cannot produce nonsense. */
export function cleanAssumptions(a: Assumptions): Assumptions {
  return {
    valueFall: clamp(a.valueFall, 0, 0.9),
    costOverrun: clamp(a.costOverrun, 0, 2),
    delayMonths: Math.round(clamp(a.delayMonths, 0, 60)),
    interestRate: clamp(a.interestRate, 0, 0.5),
    refinanceLtv: clamp(a.refinanceLtv, 0.1, 0.9),
    saleCost: clamp(a.saleCost, 0, 0.2),
    monthlyRent: clamp(a.monthlyRent, 0, 1_000_000),
    refinanceRate: clamp(a.refinanceRate, 0, 0.5),
    requiredCover: clamp(a.requiredCover, 0, 5),
  };
}

export function exitShare(d: Development, a: Assumptions): number {
  return d.exit.route === "Refinance" ? a.refinanceLtv : 1 - a.saleCost;
}

export function sensitivity(d: Development, raw: Assumptions): Sensitivity {
  const a = cleanAssumptions(raw);
  const share = exitShare(d, a);
  const finishedValue = Math.round(d.gdv * (1 - a.valueFall));
  const refinance = d.exit.route === "Refinance";
  const valueCapacity = Math.round(finishedValue * share);
  const rentCapacity = refinance ? rentalCapacity(a.monthlyRent, a.refinanceRate, a.requiredCover) : null;
  const exitProceeds = rentCapacity === null ? valueCapacity : Math.min(valueCapacity, rentCapacity);
  const months = d.durationMonths + a.delayMonths;
  const interestOwed = Math.round(d.fundingRequired * a.interestRate * (months / 12));
  const overrunCost = Math.round(d.refurbBudget * a.costOverrun);
  const owedAtExit = d.existingBorrowing + overrunCost + d.fundingRequired + interestOwed;
  const surplus = exitProceeds - owedAtExit;
  const forPrivate = Math.max(0, exitProceeds - d.existingBorrowing - overrunCost);
  const privateOwed = d.fundingRequired + interestOwed;
  const breakEvenValue = rentCapacity !== null && rentCapacity < owedAtExit ? null : Math.round(owedAtExit / share);
  const interestCover = refinance && a.monthlyRent > 0 && a.refinanceRate > 0 && valueCapacity > 0 ? (a.monthlyRent * 12) / (valueCapacity * a.refinanceRate) : null;
  return {
    finishedValue,
    exitProceeds,
    valueCapacity,
    rentCapacity,
    limitedBy: !refinance ? "sale" : rentCapacity === null ? "untested" : rentCapacity < valueCapacity ? "rent" : "value",
    principalShortfall: Math.max(0, d.fundingRequired - forPrivate),
    months,
    interestOwed,
    overrunCost,
    existingBorrowing: d.existingBorrowing,
    principal: d.fundingRequired,
    owedAtExit,
    surplus,
    privateCapitalRecovered: Math.min(1, forPrivate / privateOwed),
    breakEvenValue,
    breakEvenFall: breakEvenValue === null ? null : 1 - breakEvenValue / d.gdv,
    breakEvenRent: refinance && a.refinanceRate > 0 && a.requiredCover > 0 ? Math.ceil((owedAtExit * a.refinanceRate * a.requiredCover) / 12) : null,
    interestCover,
  };
}

/** Named tests, each worse than the last. Round numbers chosen by us, not a prediction of what is likely. */
export const SCENARIOS = [
  { key: "base", label: "As planned", valueFall: 0, costOverrun: 0, delayMonths: 0, tighter: 0, extraSaleCost: 0 },
  { key: "moderate", label: "Moderate", valueFall: 0.1, costOverrun: 0.1, delayMonths: 3, tighter: 0.05, extraSaleCost: 0.01 },
  { key: "severe", label: "Severe", valueFall: 0.2, costOverrun: 0.25, delayMonths: 9, tighter: 0.1, extraSaleCost: 0.02 },
] as const;
export type ScenarioKey = (typeof SCENARIOS)[number]["key"];

/** Applies a named scenario, keeping the interest, rent and test rate the visitor typed. */
export function applyScenario(d: Development, a: Assumptions, key: ScenarioKey): Assumptions {
  const s = SCENARIOS.find((x) => x.key === key)!;
  const base = defaultAssumptions(d);
  const tidy = (n: number) => Math.round(n * 100) / 100;
  return {
    ...a,
    valueFall: s.valueFall,
    costOverrun: s.costOverrun,
    delayMonths: s.delayMonths,
    refinanceLtv: tidy(base.refinanceLtv - s.tighter),
    saleCost: tidy(base.saleCost + s.extraSaleCost),
  };
}

/** The scenario the assumptions match, or null once the visitor has moved something. */
export function scenarioOf(d: Development, a: Assumptions): ScenarioKey | null {
  return SCENARIOS.find(({ key }) => JSON.stringify(applyScenario(d, a, key)) === JSON.stringify(a))?.key ?? null;
}

/** Sanity check used by the tests: with no interest, overrun or delay this matches the listing's own downside table. */
export function matchesListingDownside(d: Development): boolean {
  const s = sensitivity(d, defaultAssumptions(d));
  return Math.abs(s.exitProceeds - Math.round(d.gdv * exitRate(d))) <= 1;
}
