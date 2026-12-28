import { EMPTY_FILTERS, type DevelopmentSort, type Filters, type OperatorSort } from "./filters";
import type { SearchTab } from "./search";

/**
 * Shortcuts across the top of the marketplace and on the homepage. Each one is
 * an ordinary set of filters, so the chips, the count and the address always
 * describe what was pressed. None of them is a recommendation.
 */
export type Category = {
  key: string;
  label: string;
  /** What the button on the marketplace shows, so they fit in one row. Read out in full. */
  short: string;
  /** Cover for the homepage tile. */
  photo: string;
  filters: Partial<Filters>;
  /** Opens this list. Without it, the visitor stays on the list they are looking at. */
  tab?: SearchTab;
  sort?: { developments: DevelopmentSort; operators: OperatorSort };
};

export const CATEGORIES: Category[] = [
  { key: "hmo", label: "HMO specialists", short: "HMO", photo: "grey-house", filters: { strategies: ["HMO"] }, tab: "operators" },
  { key: "residential", label: "Residential developments", short: "Residential", photo: "terrace-walk", filters: { propertyTypes: ["Terraced house", "Semi-detached house", "Detached house", "Flats"] }, tab: "developments" },
  { key: "commercial", label: "Commercial conversions", short: "Commercial", photo: "brick-commercial", filters: { strategies: ["Commercial conversion"] } },
  { key: "new-build", label: "New builds", short: "New builds", photo: "newbuild-row", filters: { strategies: ["New build"] } },
  { key: "refurbishment", label: "Refurbishments", short: "Refurbishments", photo: "redbrick-villa", filters: { strategies: ["Refurbishment"] } },
  { key: "experienced", label: "Experienced operators", short: "Experienced", photo: "mill-building", filters: { minYears: 10 }, tab: "operators" },
  { key: "recent", label: "Recently added", short: "Recently added", photo: "newbuild-wave", filters: {}, sort: { developments: "newest", operators: "joined" } },
];

export const categoryFilters = (c: Category): Filters => ({ ...EMPTY_FILTERS, ...c.filters });

const same = (a: Filters, b: Filters) => (Object.keys(EMPTY_FILTERS) as (keyof Filters)[]).every((k) => JSON.stringify(a[k]) === JSON.stringify(b[k]));

/** Whether what is on screen is exactly this shortcut. */
export function categoryOn(c: Category, tab: SearchTab, f: Filters, sort: string): boolean {
  return (!c.tab || c.tab === tab) && same(categoryFilters(c), f) && (!c.sort || c.sort[tab] === sort);
}

/** The address a shortcut opens from another page. */
export function categoryHref(c: Category): string {
  const q = new URLSearchParams();
  if (c.tab === "developments") q.set("tab", "developments");
  if (c.sort) q.set("sort", c.sort.operators);
  for (const [k, v] of Object.entries(c.filters)) q.set(k, Array.isArray(v) ? v.join(",") : String(v));
  return `/marketplace?${q}`;
}
