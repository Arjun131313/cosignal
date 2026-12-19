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
  /** Refinance exits only: monthly rent the visitor expects, for the interest cover check. 0 skips it. */
  monthlyRent: number;
  /** Refinance exits only: the annual rate the visitor expects the new lender to test against. 0 skips the check. */
  refinanceRate: number;
};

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
  };
}

export type Sensitivity = {
  finishedValue: number;
  exitProceeds: number;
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
  /** The lowest finished value at which everything owed is still repaid. */
  breakEvenValue: number;
  /** How far the planned value can fall before that happens. Negative means it is short even at the planned value. */
  breakEvenFall: number;
  /** Refinance only, when rent and a test rate are entered: annual rent divided by annual interest on the new loan. */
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
  };
}

export function exitShare(d: Development, a: Assumptions): number {
  return d.exit.route === "Refinance" ? a.refinanceLtv : 1 - a.saleCost;
}

export function sensitivity(d: Development, raw: Assumptions): Sensitivity {
  const a = cleanAssumptions(raw);
  const share = exitShare(d, a);
  const finishedValue = Math.round(d.gdv * (1 - a.valueFall));
  const exitProceeds = Math.round(finishedValue * share);
  const months = d.durationMonths + a.delayMonths;
  const interestOwed = Math.round(d.fundingRequired * a.interestRate * (months / 12));
  const overrunCost = Math.round(d.refurbBudget * a.costOverrun);
  const owedAtExit = d.existingBorrowing + overrunCost + d.fundingRequired + interestOwed;
  const surplus = exitProceeds - owedAtExit;
  const forPrivate = Math.max(0, exitProceeds - d.existingBorrowing - overrunCost);
  const privateOwed = d.fundingRequired + interestOwed;
  const breakEvenValue = Math.round(owedAtExit / share);
  const interestCover =
    d.exit.route === "Refinance" && a.monthlyRent > 0 && a.refinanceRate > 0 && exitProceeds > 0 ? (a.monthlyRent * 12) / (exitProceeds * a.refinanceRate) : null;
  return {
    finishedValue,
    exitProceeds,
    months,
    interestOwed,
    overrunCost,
    existingBorrowing: d.existingBorrowing,
    principal: d.fundingRequired,
    owedAtExit,
    surplus,
    privateCapitalRecovered: Math.min(1, forPrivate / privateOwed),
    breakEvenValue,
    breakEvenFall: 1 - breakEvenValue / d.gdv,
    interestCover,
  };
}

export const SCENARIO_FALLS = [0, 0.1, 0.2, 0.3] as const;

/** The same assumptions at each of the standard value falls, for the table under the sliders. */
export function sensitivityGrid(d: Development, a: Assumptions): (Sensitivity & { fall: number })[] {
  return SCENARIO_FALLS.map((fall) => ({ fall, ...sensitivity(d, { ...a, valueFall: fall }) }));
}

/** Sanity check used by the tests: with no interest, overrun or delay this matches the listing's own downside table. */
export function matchesListingDownside(d: Development): boolean {
  const s = sensitivity(d, defaultAssumptions(d));
  return Math.abs(s.exitProceeds - Math.round(d.gdv * exitRate(d))) <= 1;
}
