import type { Region, Strategy } from "./types";

/**
 * FICTIONAL anonymous investor profiles for the demonstration's second
 * marketplace, where operators look for capital investors. Each profile is
 * one an investor chose to make findable (opt-in). It holds exactly what
 * `investorAsSeenByOperator` in src/lib/onboarding allows: which checks passed,
 * preferences and loan length. Never a name, documents, balances, or how much
 * the investor might lend.
 */

export type InvestorProfile = {
  /** Pseudonymous reference, not derived from anything about the person. */
  ref: string;
  checksPassed: ("Identity" | "Proof of funds")[];
  strategies: Strategy[];
  regions: Region[];
  durationMonths: [number, number];
  /** Month joined, as "2026-09". */
  joined: string;
  fictional: true;
};

const p = (ref: string, checksPassed: InvestorProfile["checksPassed"], strategies: Strategy[], regions: Region[], durationMonths: [number, number], joined: string): InvestorProfile => ({
  ref,
  checksPassed,
  strategies,
  regions,
  durationMonths,
  joined,
  fictional: true,
});

export const INVESTOR_PROFILES: InvestorProfile[] = [
  p("INV-3K7", ["Identity", "Proof of funds"], ["HMO", "BRRR"], ["East Midlands", "West Midlands"], [6, 18], "2026-06"),
  p("INV-8Q2", ["Identity", "Proof of funds"], ["Refurbishment", "Buy-to-let"], ["North West", "Yorkshire and the Humber"], [9, 24], "2026-07"),
  p("INV-4M9", ["Identity"], ["New build"], ["South East", "East of England"], [12, 36], "2026-08"),
  p("INV-6T1", ["Identity", "Proof of funds"], ["Commercial conversion", "HMO"], ["London", "South East"], [12, 24], "2026-05"),
  p("INV-2B5", ["Identity", "Proof of funds"], ["BRRR", "Buy-to-let"], ["North East", "Yorkshire and the Humber", "Scotland"], [6, 12], "2026-09"),
  p("INV-9H3", ["Identity", "Proof of funds"], ["HMO"], ["East Midlands"], [12, 18], "2026-10"),
  p("INV-5R8", ["Identity"], ["Refurbishment"], ["South West", "Wales"], [6, 12], "2026-10"),
  p("INV-7C4", ["Identity", "Proof of funds"], ["New build", "Commercial conversion"], ["West Midlands", "North West"], [18, 36], "2026-04"),
  p("INV-1D6", ["Identity", "Proof of funds"], ["HMO", "Refurbishment", "BRRR"], ["East Midlands", "Yorkshire and the Humber"], [9, 18], "2026-11"),
  p("INV-0W2", ["Identity", "Proof of funds"], ["Buy-to-let"], ["London"], [12, 24], "2026-08"),
];

export type InvestorFilters = { strategy: Strategy | ""; region: Region | ""; months: number | null; fundsChecked: boolean };

export const NO_INVESTOR_FILTERS: InvestorFilters = { strategy: "", region: "", months: null, fundsChecked: false };

export function filterInvestors(f: InvestorFilters, list: InvestorProfile[] = INVESTOR_PROFILES): InvestorProfile[] {
  return list.filter(
    (x) =>
      (!f.strategy || x.strategies.includes(f.strategy)) &&
      (!f.region || x.regions.includes(f.region)) &&
      (f.months == null || (x.durationMonths[0] <= f.months && f.months <= x.durationMonths[1])) &&
      (!f.fundsChecked || x.checksPassed.includes("Proof of funds")),
  );
}

/** Profiles whose stated preferences fit a listing: same strategy, same region, loan length in range. */
export function investorsMatching(l: { strategy: Strategy; region: Region; durationMonths: number }, list: InvestorProfile[] = INVESTOR_PROFILES): InvestorProfile[] {
  return filterInvestors({ strategy: l.strategy, region: l.region, months: l.durationMonths, fundsChecked: false }, list);
}
