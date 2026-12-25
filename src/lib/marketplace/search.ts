import { EMPTY_FILTERS, filterDevelopments, filterOperators, type Filters } from "./filters";
import { MULTI_FILTERS, filterParams, filtersFromParams } from "./params";

/**
 * What a search says in words. Used for the chips above the results, the
 * suggestions when nothing matches, and the names of saved searches, so all
 * three always describe the same filters.
 */

export type SearchTab = "developments" | "operators";

export type FilterChip = { key: string; label: string; without: (f: Filters) => Filters };

const pounds = (n: number) => `£${n.toLocaleString("en-GB")}`;

/** Filters that describe a loan or a building, not the operator. The operator list ignores them. */
const DEVELOPMENT_ONLY = new Set(["stages", "security", "exits", "maxMinimum", "maxDuration", "minDuration", "maxLtgdv", "openOnly"]);

export function filterChips(f: Filters, tab: SearchTab): FilterChip[] {
  const chips: (FilterChip & { field: string })[] = [];
  const one = <K extends keyof Filters>(field: K, on: boolean, label: string) => {
    if (on) chips.push({ key: field, field, label, without: (x) => ({ ...x, [field]: EMPTY_FILTERS[field] }) });
  };
  one("q", !!f.q.trim(), `“${f.q.trim()}”`);
  for (const field of MULTI_FILTERS)
    for (const v of f[field] as string[]) chips.push({ key: `${field}:${v}`, field, label: field === "exits" ? `Repays by ${v.toLowerCase()}` : v, without: (x) => ({ ...x, [field]: (x[field] as string[]).filter((y) => y !== v) }) });
  one("maxMinimum", !!f.maxMinimum, `Takes loans of ${pounds(f.maxMinimum)}`);
  one("minDuration", !!f.minDuration, `${f.minDuration} months or longer`);
  one("maxDuration", !!f.maxDuration, `${f.maxDuration} months or shorter`);
  one("maxLtgdv", !!f.maxLtgdv, `Borrowing up to ${f.maxLtgdv}% of end value`);
  one("openOnly", f.openOnly, "Seeking capital");
  one("minCompleted", !!f.minCompleted, `${f.minCompleted} or more completed`);
  one("minYears", !!f.minYears, `${f.minYears} or more years`);
  one("repayment", f.repayment !== "any", f.repayment === "no-defaults" ? "No defaults" : "Every loan repaid on time");
  one("verification", f.verification !== "any", f.verification === "fully" ? "Every check passed" : "Nothing flagged");
  one("minRating", !!f.minRating, `${f.minRating} stars and above`);
  return chips.filter((c) => tab === "developments" || !DEVELOPMENT_ONLY.has(c.field));
}

const countFor = (f: Filters, tab: SearchTab) => (tab === "developments" ? filterDevelopments(f) : filterOperators(f)).length;

/**
 * When nothing matches: which single filter, if the visitor chose to drop it,
 * would bring results back. Only ever offered. Nothing is relaxed for them.
 */
export function suggestions(f: Filters, tab: SearchTab): (FilterChip & { count: number })[] {
  return filterChips(f, tab)
    .map((c) => ({ ...c, count: countFor(c.without(f), tab) }))
    .filter((c) => c.count > 0)
    .sort((a, b) => a.count - b.count)
    .slice(0, 3);
}

/** A saved search is its address-bar query, so it opens exactly what was saved. */
export function searchQuery(f: Filters, tab: SearchTab): string {
  const q = filterParams(f);
  q.set("tab", tab);
  q.sort();
  return q.toString();
}

export function readSearch(query: string): { tab: SearchTab; name: string; count: number; href: string } {
  const p = Object.fromEntries(new URLSearchParams(query));
  // Searches saved before operators came first have no tab, and meant developments.
  const tab: SearchTab = p.tab === "operators" ? "operators" : "developments";
  const f = filtersFromParams(p);
  const words = filterChips(f, tab).map((c) => c.label);
  return { tab, name: words.join(", ") || `All ${tab}`, count: countFor(f, tab), href: `/marketplace?${new URLSearchParams({ ...p, tab })}` };
}
