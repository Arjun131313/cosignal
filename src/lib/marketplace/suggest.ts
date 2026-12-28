import { DEVELOPMENTS } from "./developments";
import { countResults } from "./facets";
import { EMPTY_FILTERS, filterDevelopments, filterOperators, placeLabel, postcodeDistrict, spellingUsed, type Filters } from "./filters";
import { OPERATORS } from "./operators";
import { filterParams } from "./params";
import type { SearchTab } from "./search";
import { REGIONS, STRATEGIES } from "./types";
import { matchesWords } from "./words";

export type SuggestionGroup = "Kinds of project" | "Places" | "Operators" | "Developments";

export type SearchSuggestion = {
  group: SuggestionGroup;
  key: string;
  label: string;
  hint: string;
  /** Where it leads from any page. */
  href: string;
  /** For a kind or a place: the filters it stands for, so the marketplace can add it to the ones already on. */
  filters?: Partial<Filters>;
};

const LIMIT = 3;
const results = (n: number, tab: SearchTab) => `${n} ${n === 1 ? tab.slice(0, -1) : tab}`;

function marketHref(f: Partial<Filters>, tab: SearchTab): string {
  const q = filterParams({ ...EMPTY_FILTERS, ...f });
  if (tab === "developments") q.set("tab", tab);
  return `/marketplace?${q}`;
}

const TOWNS = Array.from(new Set([...DEVELOPMENTS.map((d) => d.place.town), ...OPERATORS.map((o) => o.base.town)])).sort();

/**
 * What the search box offers while somebody types. Kinds and places say how
 * many results they lead to and are left out when that is none. Nothing here
 * is ranked by record or recommended: matches keep the order of the lists.
 */
export function searchSuggestions(typed: string, tab: SearchTab): SearchSuggestion[] {
  const q = postcodeDistrict(typed) ? typed : (spellingUsed(typed) ?? typed);
  const counted = (group: SuggestionGroup, label: string, filters: Partial<Filters>): SearchSuggestion[] => {
    const n = countResults({ ...EMPTY_FILTERS, ...filters }, tab);
    return n ? [{ group, key: `${group}:${label}`, label, hint: results(n, tab), href: marketHref(filters, tab), filters }] : [];
  };
  const kinds = (list: readonly (typeof STRATEGIES)[number][]) => list.flatMap((s) => counted("Kinds of project", s, { strategies: [s] }));

  if (!typed.trim()) return kinds(STRATEGIES);

  const places = [
    ...REGIONS.filter((r) => matchesWords(q, r)).flatMap((r) => counted("Places", r, { regions: [r] })),
    ...TOWNS.filter((t) => matchesWords(q, t) && !(REGIONS as readonly string[]).includes(t)).flatMap((t) => counted("Places", t, { q: t })),
  ];
  const f = { ...EMPTY_FILTERS, q };
  const operators = filterOperators(f).map((o): SearchSuggestion => ({ group: "Operators", key: `o:${o.slug}`, label: o.company, hint: `${o.lead.name}, ${o.base.town}`, href: `/marketplace/operators/${o.slug}` }));
  const developments = filterDevelopments(f).map((d): SearchSuggestion => ({ group: "Developments", key: `d:${d.slug}`, label: d.title, hint: placeLabel(d.place), href: `/marketplace/developments/${d.slug}` }));
  const people = tab === "operators" ? [operators, developments] : [developments, operators];
  return [kinds(STRATEGIES.filter((s) => matchesWords(q, s))), places, ...people].flatMap((g) => g.slice(0, LIMIT));
}
