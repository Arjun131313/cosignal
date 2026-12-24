import { EMPTY_FILTERS, filterDevelopments, type Filters } from "./filters";
import { filterParams } from "./params";
import { DEVELOPMENTS } from "./developments";
import { STRATEGIES, type Development, type Region, type Strategy } from "./types";

/**
 * Compares open developments with what an investor said they are looking for.
 * It only checks stated facts against stated preferences. It does not score,
 * rank by quality, assess risk or say whether a loan suits anyone.
 *
 * Every page that shows matches uses this file, so the dashboard, the
 * marketplace link and any alert can never disagree.
 */

/** must: never shown without it. prefer: shown, with the gap spelled out. */
export type Strength = "must" | "prefer";

export type Preferences = {
  regions: { values: Region[]; strength: Strength };
  strategies: { values: Strategy[]; strength: Strength };
  /** Loan length in months, both ends included. */
  duration: { min: number; max: number; strength: Strength };
  /** What the investor would lend to one project, in pounds. */
  amount: { value: number; strength: Strength };
};

export type Match = {
  development: Development;
  kind: "exact" | "partial";
  /** Short phrases for what was met, ready to join into a sentence. */
  met: string[];
  /** A sentence for each preference that was not met. */
  unmet: string[];
};

const pounds = (n: number) => `£${n.toLocaleString("en-GB")}`;
const list = (parts: string[]) => (parts.length < 2 ? (parts[0] ?? "") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`);

/** Null when the development misses something the investor must have. */
export function matchDevelopment(d: Development, p: Preferences): Match | null {
  const checks: { ok: boolean; strength: Strength; met: string; unmet: string }[] = [
    { ok: p.regions.values.includes(d.place.region), strength: p.regions.strength, met: `${d.place.region} preference`, unmet: `It is in ${d.place.region}, outside the areas you chose.` },
    { ok: d.minimumParticipation <= p.amount.value, strength: p.amount.strength, met: `${pounds(p.amount.value)} loan size`, unmet: `The smallest loan is ${pounds(d.minimumParticipation)}, more than your ${pounds(p.amount.value)}.` },
    { ok: p.strategies.values.includes(d.strategy), strength: p.strategies.strength, met: `${d.strategy} strategy`, unmet: `The strategy is ${d.strategy}, not ${p.strategies.values.join(", ").replace(/, ([^,]*)$/, " or $1")}.` },
    {
      ok: d.durationMonths >= p.duration.min && d.durationMonths <= p.duration.max,
      strength: p.duration.strength,
      met: `${d.durationMonths}-month duration`,
      unmet: `It lasts ${d.durationMonths} months, outside your ${p.duration.min} to ${p.duration.max}.`,
    },
  ];
  if (checks.some((c) => !c.ok && c.strength === "must")) return null;
  const unmet = checks.filter((c) => !c.ok).map((c) => c.unmet);
  return { development: d, kind: unmet.length ? "partial" : "exact", met: checks.filter((c) => c.ok).map((c) => c.met), unmet };
}

/** Open developments that meet every must-have: exact matches first, then partial ones, newest first in each. */
export function matchesFor(p: Preferences, developments: readonly Development[] = DEVELOPMENTS): Match[] {
  return developments
    .filter((d) => d.status === "Seeking capital")
    .map((d) => matchDevelopment(d, p))
    .filter((m): m is Match => m !== null)
    .sort((a, b) => (a.kind === b.kind ? b.development.listed.localeCompare(a.development.listed) : a.kind === "exact" ? -1 : 1));
}

export const whyShown = (m: Match) => `Matches your ${list(m.met)}.`;

/** The must-haves as marketplace filters, so "see all" shows the same developments and never a wider set. */
export function mustHaveFilters(p: Preferences): Filters {
  return {
    ...EMPTY_FILTERS,
    regions: p.regions.strength === "must" ? p.regions.values : [],
    strategies: p.strategies.strength === "must" ? p.strategies.values : [],
    minDuration: p.duration.strength === "must" ? p.duration.min : 0,
    maxDuration: p.duration.strength === "must" ? p.duration.max : 0,
    maxMinimum: p.amount.strength === "must" ? p.amount.value : 0,
    openOnly: true,
  };
}

export const matchesHref = (p: Preferences) => `/marketplace?${filterParams(mustHaveFilters(p))}`;

/** Used by the tests to prove the link and the list agree. */
export const slugsBehindLink = (p: Preferences) => filterDevelopments(mustHaveFilters(p)).map((d) => d.slug);

const NORTH_AND_MIDLANDS: Region[] = ["North East", "North West", "Yorkshire and the Humber", "East Midlands", "West Midlands"];

/** What the fictional investor on the demonstration dashboard asked for. */
export const DEMO_PREFERENCES: Preferences = {
  regions: { values: NORTH_AND_MIDLANDS, strength: "must" },
  strategies: { values: STRATEGIES.filter((s) => s === "HMO" || s === "BRRR" || s === "Refurbishment"), strength: "prefer" },
  duration: { min: 9, max: 18, strength: "must" },
  amount: { value: 25_000, strength: "must" },
};

export const DEMO_PREFERENCES_TEXT = "Must be in the North or Midlands, 9 to 18 months, and take a loan of £25,000. HMO, BRRR or refurbishment preferred.";
