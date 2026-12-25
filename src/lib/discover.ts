import type { FoundListingRow, InvestorPreferencesFields, Json, FoundOperatorRow, OperatorRecordRow } from "./database.types";
import { PROPERTY_TYPES, REGIONS, SECURITY, STAGES, STRATEGIES } from "./marketplace/types";

/**
 * Words and address-bar form for finding real projects. The database decides
 * what is shown, what matches and what does not (listing_fit() and
 * search_listings() in supabase/migrations/20261225000520): nothing here
 * filters or matches anything, so a page, a saved search and an alert always
 * agree.
 */

export const LIST_FILTERS = {
  regions: { label: "Area", options: REGIONS },
  strategies: { label: "Strategy", options: STRATEGIES },
  property_types: { label: "Property type", options: PROPERTY_TYPES },
  security: { label: "Security offered", options: SECURITY },
  stages: { label: "Stage", options: STAGES },
  exits: { label: "Plans to repay by", options: ["Refinance", "Sale"] },
} as const;
type ListKey = keyof typeof LIST_FILTERS;
const LIST_KEYS = Object.keys(LIST_FILTERS) as ListKey[];

const pounds = (n: number) => `£${n.toLocaleString("en-GB")}`;

export const NUMBER_FILTERS = {
  months_min: { label: "Shortest loan (months)", chip: (n: number) => `${n} months or longer`, max: 120 },
  months_max: { label: "Longest loan (months)", chip: (n: number) => `${n} months or shorter`, max: 120 },
  smallest_max: { label: "Takes a loan of (£)", chip: (n: number) => `Takes a loan of ${pounds(n)}`, max: 100_000_000 },
  funding_min: { label: "Funding sought, from (£)", chip: (n: number) => `Seeking ${pounds(n)} or more`, max: 500_000_000 },
  funding_max: { label: "Funding sought, up to (£)", chip: (n: number) => `Seeking up to ${pounds(n)}`, max: 500_000_000 },
  borrowing_max: { label: "Most borrowing (% of finished value)", chip: (n: number) => `Borrowing up to ${n}% of finished value`, max: 1000 },
  projects_min: { label: "Past projects listed by the operator, at least", chip: (n: number) => `${n} or more past projects listed`, max: 100 },
} as const;
type NumberKey = keyof typeof NUMBER_FILTERS;
const NUMBER_KEYS = Object.keys(NUMBER_FILTERS) as NumberKey[];

export type ListingFilters = { q?: string; matching?: true; saved?: true } & Partial<Record<ListKey, string[]>> & Partial<Record<NumberKey, number>>;

export const SORTS = [
  { key: "newest", label: "Newest first" },
  { key: "match", label: "Closest to what you look for" },
  { key: "funding_low", label: "Smallest funding first" },
  { key: "funding_high", label: "Largest funding first" },
  { key: "shortest", label: "Shortest loan first" },
  { key: "borrowing_low", label: "Least borrowing first" },
] as const;
export type ListingSort = (typeof SORTS)[number]["key"];

export const PAGE_SIZE = 12;
export const COMPARE_MAX = 4;

type Params = Record<string, string | string[] | undefined>;
export type Search = { filters: ListingFilters; sort: ListingSort; page: number; compare: string[] };

const all = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []).flatMap((x) => x.split(","));
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const idList = (v: string | string[] | undefined, most: number) => [...new Set(all(v).filter((x) => UUID.test(x)).map((x) => x.toLowerCase()))].slice(0, most);

/** Reads a search from the address bar. Anything unknown is left out, never guessed at. */
export function readSearch(p: Params): Search {
  const f: ListingFilters = {};
  const q = (all(p.q).join(",") ?? "").trim().slice(0, 80);
  if (q) f.q = q;
  for (const k of LIST_KEYS) {
    const asked = new Set(all(p[k]));
    const picked = (LIST_FILTERS[k].options as readonly string[]).filter((o) => asked.has(o));
    if (picked.length) f[k] = picked;
  }
  for (const k of NUMBER_KEYS) {
    const raw = (all(p[k]).join("") ?? "").replace(/[£%\s]/g, "");
    const n = /^\d{1,9}$/.test(raw) ? Number(raw) : 0;
    if (n > 0) f[k] = Math.min(n, NUMBER_FILTERS[k].max);
  }
  if (all(p.matching)[0] === "1") f.matching = true;
  if (all(p.saved)[0] === "1") f.saved = true;
  const sort = SORTS.find((s) => s.key === all(p.sort)[0])?.key ?? "newest";
  const page = Number(all(p.page)[0]);
  return { filters: f, sort, page: Number.isInteger(page) && page > 1 && page <= 1000 ? page : 1, compare: idList(p.compare, COMPARE_MAX) };
}

/** The same, from the part of an address after the question mark. */
export function searchFromQuery(query: string): Search {
  const q = new URLSearchParams(query);
  return readSearch(Object.fromEntries([...new Set(q.keys())].map((k) => [k, q.getAll(k)])));
}

/** Name and value of each hidden box or address part. */
export function searchPairs(s: Partial<Search>): [string, string][] {
  const f = s.filters ?? {};
  const out: [string, string][] = [];
  if (f.q) out.push(["q", f.q]);
  for (const k of LIST_KEYS) for (const v of f[k] ?? []) out.push([k, v]);
  for (const k of NUMBER_KEYS) if (f[k]) out.push([k, String(f[k])]);
  if (f.matching) out.push(["matching", "1"]);
  if (f.saved) out.push(["saved", "1"]);
  if (s.sort && s.sort !== "newest") out.push(["sort", s.sort]);
  if (s.page && s.page > 1) out.push(["page", String(s.page)]);
  if (s.compare?.length) out.push(["compare", s.compare.join(",")]);
  return out;
}

export function searchHref(s: Partial<Search>, path = "/app/discover"): string {
  const q = new URLSearchParams(searchPairs(s)).toString();
  return q ? `${path}?${q}` : path;
}

/** One chip for each filter in use, with the same search without it. */
export function searchChips(f: ListingFilters): { key: string; label: string; without: ListingFilters }[] {
  const drop = (k: keyof ListingFilters) => Object.fromEntries(Object.entries(f).filter(([x]) => x !== k)) as ListingFilters;
  const chips: { key: string; label: string; without: ListingFilters }[] = [];
  if (f.q) chips.push({ key: "q", label: `“${f.q}”`, without: drop("q") });
  if (f.matching) chips.push({ key: "matching", label: "Fits what you look for", without: drop("matching") });
  if (f.saved) chips.push({ key: "saved", label: "Saved by you", without: drop("saved") });
  for (const k of LIST_KEYS)
    for (const v of f[k] ?? []) {
      const rest = f[k]!.filter((x) => x !== v);
      chips.push({ key: `${k}:${v}`, label: k === "exits" ? `Plans to repay by ${v.toLowerCase()}` : v, without: rest.length ? { ...f, [k]: rest } : drop(k) });
    }
  for (const k of NUMBER_KEYS) if (f[k]) chips.push({ key: k, label: NUMBER_FILTERS[k].chip(f[k]!), without: drop(k) });
  return chips;
}

export const describeSearch = (f: ListingFilters) => searchChips(f).map((c) => c.label).join(", ") || "Every project";

/** Filters come back from the database as plain JSON. Read them the same way as the address bar. */
export function storedFilters(v: Json): ListingFilters {
  if (!v || typeof v !== "object" || Array.isArray(v)) return {};
  const p = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x === true ? "1" : Array.isArray(x) ? x.map(String) : String(x)]));
  return readSearch(p).filters;
}

/* What fits and what does not ----------------------------------------------- */

export type FitKey = "regions" | "strategies" | "property_types" | "months" | "amount" | "security" | "borrowing" | "projects";
type Fitted = Pick<FoundListingRow, "fit" | "met" | "unmet" | "region" | "strategy" | "property_type" | "duration_months" | "smallest_loan" | "funding_sought" | "security" | "existing_borrowing" | "finished_value" | "operator_projects">;

/** Rounded up when it is over a limit by a fraction, so the sentence never seems to contradict itself. */
export const borrowingPercent = (l: Pick<Fitted, "existing_borrowing" | "funding_sought" | "finished_value">) =>
  l.finished_value > 0 ? Math.ceil(((l.existing_borrowing + l.funding_sought) * 100) / l.finished_value) : null;

const MET: Record<FitKey, (l: Fitted) => string> = {
  regions: (l) => `it is in ${l.region}`,
  strategies: (l) => `the strategy is ${l.strategy}`,
  property_types: (l) => `the property type is ${l.property_type?.toLowerCase()}`,
  months: (l) => `the loan is ${l.duration_months} months`,
  amount: (l) => `it takes loans from ${pounds(l.smallest_loan)}`,
  security: (l) => `the security offered is a ${l.security.toLowerCase()}`,
  borrowing: (l) => `borrowing is ${borrowingPercent(l)}% of the finished value`,
  projects: (l) => `the operator lists ${l.operator_projects} past ${l.operator_projects === 1 ? "project" : "projects"}`,
};
const UNMET: Record<FitKey, (l: Fitted) => string> = {
  regions: (l) => `It is in ${l.region}, outside the areas you chose.`,
  strategies: (l) => `The strategy is ${l.strategy}, which you did not choose.`,
  property_types: (l) => `The property type is ${l.property_type?.toLowerCase()}, which you did not choose.`,
  months: (l) => `The loan is ${l.duration_months} months, outside the length you chose.`,
  amount: (l) => `It takes loans from ${pounds(l.smallest_loan)} and seeks ${pounds(l.funding_sought)}, which does not fit the amounts you gave.`,
  security: (l) => `The security offered is a ${l.security.toLowerCase()}, which you did not choose.`,
  borrowing: (l) => (borrowingPercent(l) === null ? "No finished value is given, so borrowing cannot be compared with your limit." : `Borrowing is ${borrowingPercent(l)}% of the finished value, over your limit.`),
  projects: (l) => `The operator lists ${l.operator_projects} past ${l.operator_projects === 1 ? "project" : "projects"}, fewer than you asked for.`,
};

const known = (keys: string[]) => keys.filter((k): k is FitKey => k in MET);
const join = (parts: string[]) => (parts.length < 2 ? (parts[0] ?? "") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`);

export const FIT_LABEL = { exact: "Fits everything you asked for", partial: "Fits some of what you asked for", missed: "Does not fit what you asked for", none: "" } as const;

/** Why a project is shown and what about it does not fit. Never a view on whether it is any good. */
export function explainFit(l: Fitted): { label: string; why: string; gaps: string[] } {
  if (l.fit === "none") return { label: "", why: "", gaps: [] };
  const met = known(l.met).map((k) => MET[k](l));
  return { label: FIT_LABEL[l.fit], why: met.length ? `${join(met)}.`.replace(/^./, (c) => c.toUpperCase()) : "", gaps: known(l.unmet).map((k) => UNMET[k](l)) };
}

const DAY = 86_400_000;
/** "New" is first published in the last 14 days; "Published again" was taken down and checked again in that time, so its details may have changed. */
export function freshness(l: Pick<FoundListingRow, "published_at" | "first_published_at">, now: number): "New" | "Published again" | null {
  const since = (d: string) => now - Date.parse(d);
  if (since(l.first_published_at) < 14 * DAY) return "New";
  return since(l.published_at) < 14 * DAY && l.published_at !== l.first_published_at ? "Published again" : null;
}

/* What an investor looks for ------------------------------------------------ */

export const STRENGTHS = [
  { key: "must", label: "Must have" },
  { key: "prefer", label: "Preferred" },
  { key: "flexible", label: "Flexible" },
] as const;
export type Strength = (typeof STRENGTHS)[number]["key"];

export const WISHES: { key: FitKey; label: string }[] = [
  { key: "regions", label: "Areas" },
  { key: "strategies", label: "Kinds of project" },
  { key: "property_types", label: "Property types" },
  { key: "months", label: "Loan length" },
  { key: "amount", label: "Amount" },
  { key: "security", label: "Security" },
  { key: "borrowing", label: "Borrowing" },
  { key: "projects", label: "Experience" },
];

export const strengthOf = (p: Pick<InvestorPreferencesFields, "strength"> | null | undefined, k: FitKey): Strength => p?.strength?.[k] ?? (k === "months" ? "flexible" : "prefer");

/** What an investor can ask of an operator's loan record. The database applies it (search_operators). */
export const RECORD_FILTERS = [
  { key: "confirmed", label: "At least one loan confirmed by both sides" },
  { key: "repaid", label: "At least one loan repaid on time, confirmed by both sides" },
  { key: "no_problems", label: "Loans recorded, none late, overdue, delayed or ever disputed" },
] as const;

const loans = (n: number) => `${n} ${n === 1 ? "loan" : "loans"}`;

/** One line for a card. Problems are always named, and an empty record says so. */
export function recordLine(r: OperatorRecordRow | undefined): string {
  if (!r) return "";
  const bad = [
    [r.late, "repaid late"],
    [r.overdue, "past the due date, repayment not confirmed"],
    [r.disputed, "disputed now"],
    [r.settled, "disputed and later settled"],
    [r.delays, "with a delay reported"],
  ].flatMap(([n, what]) => (n ? [`${n} ${what}`] : []));
  const past = r.past_loans ? ` ${r.past_loans} past ${r.past_loans === 1 ? "loan" : "loans"} written down afterwards${r.past_not_repaid ? `, ${r.past_not_repaid} not repaid in full` : ""}${r.past_waiting ? `, ${r.past_waiting} waiting for the lender's answer` : ""}.` : "";
  return r.loans ? `${loans(r.loans)} recorded, ${r.confirmed} confirmed by both, ${r.on_time} repaid on time${bad.length ? `, ${bad.join(", ")}` : ""}.${past}` : `No loans recorded yet.${past}`;
}

export type ComparedOperator = { operator: FoundOperatorRow; record: OperatorRecordRow };

/** Every row says what it is out of, so one good loan never looks like a long history. */
export const OPERATOR_ROWS: [label: string, value: (o: ComparedOperator) => string][] = [
  ["Company", ({ operator: o }) => o.company_name ?? "None checked"],
  ["Works in", ({ operator: o }) => o.regions.join(", ") || "Nothing listed"],
  ["Kinds of project", ({ operator: o }) => o.strategies.join(", ") || "Nothing listed"],
  ["Open projects", ({ operator: o }) => String(o.open_projects)],
  ["Past projects, self-reported", ({ operator: o }) => String(o.past_projects)],
  ["Loans recorded", ({ record: r }) => String(r.loans)],
  ["Confirmed by both sides", ({ record: r }) => (r.loans ? `${r.confirmed} of ${r.loans}` : "No loans")],
  ["Repaid on time, confirmed by both", ({ record: r }) => (r.confirmed ? `${r.on_time} of ${r.confirmed} confirmed` : "None confirmed")],
  ["Repaid late", ({ record: r }) => outOf(r.late, r.loans)],
  ["Past the due date, repayment not confirmed", ({ record: r }) => outOf(r.overdue, r.loans)],
  ["With a delay reported", ({ record: r }) => outOf(r.delays, r.loans)],
  ["Disputed now", ({ record: r }) => outOf(r.disputed, r.loans)],
  ["Disputed, later settled", ({ record: r }) => outOf(r.settled, r.loans)],
  ["Past loans, written down afterwards", ({ record: r }) => (r.past_loans ? `${r.past_loans}: ${r.past_not_repaid} not repaid in full, ${r.past_late} late${r.past_waiting ? `, ${r.past_waiting} waiting for the lender's answer` : ""}` : "None listed")],
  ["Investor reviews", ({ record: r }) => (r.reviews ? `${r.rating} out of 5, from ${r.reviews} ${r.reviews === 1 ? "review" : "reviews"}` : "None yet")],
];

function outOf(n: number, all: number): string {
  return all ? `${n} of ${all}` : "No loans";
}
