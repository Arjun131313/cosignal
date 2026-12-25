import { EMPTY_FILTERS, filterDevelopments, loanToGdv, ratioPercent, type Filters } from "./filters";
import { filterParams } from "./params";
import { DEVELOPMENTS } from "./developments";
import { operatorBySlug } from "./operators";
import { STRATEGIES, type Development, type Region, type Security, type Strategy } from "./types";

/**
 * Compares open developments with what an investor said they are looking for.
 * It only checks stated facts against stated preferences. It does not score,
 * rank by quality, assess risk or say whether a loan suits anyone.
 *
 * Every page that shows matches uses this file, so the dashboard, the
 * marketplace link and any alert can never disagree.
 */

/** must: never shown without it. prefer: shown, with the gap spelled out. flexible: not looked at. */
export const STRENGTHS = { must: "Must have", prefer: "Preferred", flexible: "Flexible" } as const;
export type Strength = keyof typeof STRENGTHS;

export type Preferences = {
  regions: { values: Region[]; strength: Strength };
  strategies: { values: Strategy[]; strength: Strength };
  /** Loan length in months, both ends included. */
  duration: { min: number; max: number; strength: Strength };
  /** What the investor would lend to one project, in pounds. */
  amount: { value: number; strength: Strength };
  /** Most borrowing accepted, as a percentage of the finished value. */
  leverage: { value: number; strength: Strength };
  security: { values: Security[]; strength: Strength };
  /** Fewest developments the operator has completed. */
  experience: { value: number; strength: Strength };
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

const or = (parts: readonly string[]) => (parts.length < 2 ? (parts[0] ?? "") : `${parts.slice(0, -1).join(", ")} or ${parts.at(-1)}`);

/** Null when the development misses something the investor must have. */
export function matchDevelopment(d: Development, p: Preferences): Match | null {
  const completed = operatorBySlug(d.operatorSlug)?.completed ?? 0;
  const ltgdv = loanToGdv(d);
  const checks: { ok: boolean; strength: Strength; met: string; unmet: string }[] = [
    { ok: p.regions.values.includes(d.place.region), strength: p.regions.strength, met: `${d.place.region} preference`, unmet: `It is in ${d.place.region}, outside the areas you chose.` },
    { ok: d.minimumParticipation <= p.amount.value, strength: p.amount.strength, met: `${pounds(p.amount.value)} loan size`, unmet: `The smallest loan is ${pounds(d.minimumParticipation)}, more than your ${pounds(p.amount.value)}.` },
    { ok: p.strategies.values.includes(d.strategy), strength: p.strategies.strength, met: `${d.strategy} strategy`, unmet: `The strategy is ${d.strategy}, not ${or(p.strategies.values)}.` },
    {
      ok: d.durationMonths >= p.duration.min && d.durationMonths <= p.duration.max,
      strength: p.duration.strength,
      met: `${d.durationMonths}-month duration`,
      unmet: `It lasts ${d.durationMonths} months, outside your ${p.duration.min} to ${p.duration.max}.`,
    },
    { ok: ltgdv * 100 <= p.leverage.value, strength: p.leverage.strength, met: `limit of ${p.leverage.value}% borrowing`, unmet: `Borrowing is ${ratioPercent(ltgdv)} of the finished value, over your ${p.leverage.value}%.` },
    { ok: p.security.values.includes(d.security), strength: p.security.strength, met: `${d.security.toLowerCase()} preference`, unmet: `The security is a ${d.security.toLowerCase()}, not a ${or(p.security.values).toLowerCase()}.` },
    { ok: completed >= p.experience.value, strength: p.experience.strength, met: `minimum of ${p.experience.value} completed`, unmet: `The operator has completed ${completed}, fewer than your ${p.experience.value}.` },
  ];
  const asked = checks.filter((c) => c.strength !== "flexible");
  if (asked.some((c) => !c.ok && c.strength === "must")) return null;
  const unmet = asked.filter((c) => !c.ok).map((c) => c.unmet);
  return { development: d, kind: unmet.length ? "partial" : "exact", met: asked.filter((c) => c.ok).map((c) => c.met), unmet };
}

/** Open developments that meet every must-have: exact matches first, then partial ones, newest first in each. */
export function matchesFor(p: Preferences, developments: readonly Development[] = DEVELOPMENTS): Match[] {
  return developments
    .filter((d) => d.status === "Seeking capital")
    .map((d) => matchDevelopment(d, p))
    .filter((m): m is Match => m !== null)
    .sort((a, b) => (a.kind === b.kind ? b.development.listed.localeCompare(a.development.listed) : a.kind === "exact" ? -1 : 1));
}

export const whyShown = (m: Match) => (m.met.length ? `Matches your ${list(m.met)}.` : "Shown because you have not set any limits.");

/** The must-haves as marketplace filters, so "see all" shows the same developments and never a wider set. */
export function mustHaveFilters(p: Preferences): Filters {
  return {
    ...EMPTY_FILTERS,
    regions: p.regions.strength === "must" ? p.regions.values : [],
    strategies: p.strategies.strength === "must" ? p.strategies.values : [],
    minDuration: p.duration.strength === "must" ? p.duration.min : 0,
    maxDuration: p.duration.strength === "must" ? p.duration.max : 0,
    maxMinimum: p.amount.strength === "must" ? p.amount.value : 0,
    maxLtgdv: p.leverage.strength === "must" ? p.leverage.value : 0,
    security: p.security.strength === "must" ? p.security.values : [],
    minCompleted: p.experience.strength === "must" ? p.experience.value : 0,
    openOnly: true,
  };
}

export const matchesHref = (p: Preferences) => `/marketplace?tab=developments&${filterParams(mustHaveFilters(p))}`;

/** Used by the tests to prove the link and the list agree. */
export const slugsBehindLink = (p: Preferences) => filterDevelopments(mustHaveFilters(p)).map((d) => d.slug);

const NORTH_AND_MIDLANDS: Region[] = ["North East", "North West", "Yorkshire and the Humber", "East Midlands", "West Midlands"];

/** What the fictional investor on the demonstration dashboard asked for. */
export const DEMO_PREFERENCES: Preferences = {
  regions: { values: NORTH_AND_MIDLANDS, strength: "must" },
  strategies: { values: STRATEGIES.filter((s) => s === "HMO" || s === "BRRR" || s === "Refurbishment"), strength: "prefer" },
  duration: { min: 9, max: 18, strength: "must" },
  amount: { value: 25_000, strength: "must" },
  leverage: { value: 70, strength: "flexible" },
  security: { values: ["First legal charge"], strength: "flexible" },
  experience: { value: 3, strength: "flexible" },
};

const inWords: Record<keyof Preferences, (p: Preferences) => string> = {
  regions: ({ regions: { values } }) => (NORTH_AND_MIDLANDS.length === values.length && NORTH_AND_MIDLANDS.every((r) => values.includes(r)) ? "in the North or Midlands" : `in ${or(values)}`),
  duration: ({ duration: d }) => `${d.min} to ${d.max} months`,
  amount: ({ amount }) => `takes a loan of ${pounds(amount.value)}`,
  strategies: ({ strategies }) => or(strategies.values),
  leverage: ({ leverage }) => `borrowing up to ${leverage.value}% of the finished value`,
  security: ({ security }) => or(security.values).toLowerCase(),
  experience: ({ experience }) => `an operator with ${experience.value} or more completed`,
};

/** "Must have: in the North or Midlands, 9 to 18 months. Preferred: HMO." Flexible ones are left out. */
export function describePreferences(p: Preferences): string {
  const say = (strength: Strength) => (Object.keys(inWords) as (keyof Preferences)[]).filter((k) => p[k].strength === strength).map((k) => inWords[k](p));
  const must = say("must");
  const prefer = say("prefer");
  return [must.length && `Must have: ${must.join("; ")}.`, prefer.length && `Preferred: ${prefer.join("; ")}.`].filter(Boolean).join(" ") || "No limits set.";
}

/** Null when the preferences make sense, otherwise what to fix. An empty list would silently match nothing. */
export function preferencesProblem(p: Preferences): string | null {
  if (p.regions.strength !== "flexible" && !p.regions.values.length) return "Choose at least one area, or make location flexible.";
  if (p.strategies.strength !== "flexible" && !p.strategies.values.length) return "Choose at least one strategy, or make strategy flexible.";
  if (p.security.strength !== "flexible" && !p.security.values.length) return "Choose at least one kind of security, or make it flexible.";
  if (p.duration.min > p.duration.max) return "The shortest length is longer than the longest.";
  if (!(p.amount.value >= 1_000)) return "Enter how much you would lend to one project, at least £1,000.";
  return null;
}
