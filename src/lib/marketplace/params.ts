import { EMPTY_FILTERS, type Filters } from "./filters";
import { EXIT_ROUTES, PROPERTY_TYPES, REGIONS, SECURITY, STAGES, STRATEGIES } from "./types";

export const MULTI_FILTERS = ["regions", "strategies", "propertyTypes", "stages", "security", "exits"] as const;
export const NUM_FILTERS = ["maxMinimum", "maxDuration", "minDuration", "minCompleted", "minYears", "minRating", "maxLtgdv"] as const;

type Params = Record<string, string | string[] | undefined>;

/** Read filters from the address bar so a filtered view can be bookmarked or shared. Unknown values are ignored. */
export function filtersFromParams(p: Params): Filters {
  const one = (k: string) => (Array.isArray(p[k]) ? p[k]![0] : (p[k] as string | undefined));
  const f: Filters = { ...EMPTY_FILTERS };
  f.q = (one("q") ?? "").slice(0, 80);
  const allowed = { regions: REGIONS, strategies: STRATEGIES, propertyTypes: PROPERTY_TYPES, stages: STAGES, security: SECURITY, exits: EXIT_ROUTES } as const;
  for (const k of MULTI_FILTERS) {
    const v = one(k);
    const list = (v ? v.split(",") : []).filter((x) => (allowed[k] as readonly string[]).includes(x));
    (f[k] as string[]) = list;
  }
  for (const k of NUM_FILTERS) {
    const n = Number(one(k));
    if (Number.isFinite(n) && n > 0) f[k] = n;
  }
  const rep = one("repayment");
  if (rep === "all-on-time" || rep === "no-defaults") f.repayment = rep;
  const ver = one("verification");
  if (ver === "fully" || ver === "no-flags") f.verification = ver;
  f.openOnly = one("open") === "1";
  return f;
}

/** The address-bar form of a set of filters, the other way round from filtersFromParams. */
export function filterParams(f: Filters): URLSearchParams {
  const q = new URLSearchParams();
  if (f.q.trim()) q.set("q", f.q.trim());
  for (const k of MULTI_FILTERS) if (f[k].length) q.set(k, f[k].join(","));
  for (const k of NUM_FILTERS) if (f[k]) q.set(k, String(f[k]));
  if (f.repayment !== "any") q.set("repayment", f.repayment);
  if (f.verification !== "any") q.set("verification", f.verification);
  if (f.openOnly) q.set("open", "1");
  return q;
}

/** Filters that only a development can match. */
const DEVELOPMENT_PARAMS = ["stages", "security", "exits", "maxMinimum", "maxDuration", "minDuration", "maxLtgdv", "open"];

/** Operators come first. An address with no tab opens developments only when it filters on something operators do not have. */
export function tabFromParams(p: Params): "developments" | "operators" {
  const t = paramOne(p, "tab");
  if (t === "developments" || t === "operators") return t;
  return DEVELOPMENT_PARAMS.some((k) => paramOne(p, k)) ? "developments" : "operators";
}

export function paramOne(p: Params, k: string): string | undefined {
  const v = p[k];
  return Array.isArray(v) ? v[0] : v;
}
