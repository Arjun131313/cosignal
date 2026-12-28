import { filterDevelopments, filterOperators, type Filters } from "./filters";
import type { SearchTab } from "./search";
import type { MULTI_FILTERS } from "./params";

export type MultiField = (typeof MULTI_FILTERS)[number];

export const countResults = (f: Filters, tab: SearchTab): number => (tab === "developments" ? filterDevelopments(f) : filterOperators(f)).length;

/**
 * How many results each choice in one group leads to, with every other filter
 * left as it is. The choices already made in the same group are set aside,
 * because ticking a second one adds results instead of removing them.
 */
export function facetCounts(f: Filters, tab: SearchTab, field: MultiField, options: readonly string[]): Record<string, number> {
  return Object.fromEntries(options.map((o) => [o, countResults({ ...f, [field]: [o] }, tab)]));
}
