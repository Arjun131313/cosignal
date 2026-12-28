"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronDown, LayoutGrid, List, Map as MapIcon, Search, SlidersHorizontal, X } from "lucide-react";
import {
  DEVELOPMENTS,
  DEVELOPMENT_SORTS,
  EMPTY_FILTERS,
  OPERATOR_SORTS,
  PROPERTY_TYPES,
  REGIONS,
  SECURITY,
  STAGES,
  STRATEGIES,
  filterDevelopments,
  filterOperators,
  sortDevelopments,
  sortOperators,
  filterParams,
  filtersFromParams,
  postcodeDistrict,
  EXIT_ROUTES,
  MULTI_FILTERS as MULTI,
  filterChips,
  searchQuery,
  suggestions,
  countResults,
  facetCounts,
  spellingUsed,
  tabFromParams,
  mustHaveFilters,
  CATEGORIES,
  categoryFilters,
  categoryOn,
  type Category,
  type DevelopmentSort,
  type Filters,
  type OperatorSort,
  type Development,
  type Operator,
} from "@/lib/marketplace";
import { DevelopmentCard, OperatorCard } from "./cards";
import { MapRow } from "./map-row";
import { SearchBox } from "./search-box";
import { UkMap } from "./uk-map";
import { usePreferences } from "../dashboards/preferences-store";
import { CompareTray } from "./actions";
import { RecentlyViewed } from "./recently-viewed";
import { toggleSaved, useSaved } from "./saved-store";
import { buttonClass, cx } from "../ui";

export type Tab = "developments" | "operators";
export type View = "grid" | "list" | "map";

/** Adds a suggestion to the filters already on, in place of whatever was typed. */
function addFilters(f: Filters, more: Partial<Filters>): Filters {
  const next: Filters = { ...f, q: "", ...more };
  for (const k of MULTI) if (more[k]) (next[k] as string[]) = Array.from(new Set([...(f[k] as string[]), ...(more[k] as string[])]));
  return next;
}

/** How many results a phone shows before "Show all". */
const PHONE_FIRST = 6;

function toQuery(tab: Tab, view: View, sort: string, f: Filters): string {
  const filters = filterParams(f);
  const q = new URLSearchParams();
  if (tab !== "operators") q.set("tab", tab);
  if (view !== "grid") q.set("view", view);
  if (sort !== (tab === "developments" ? "newest" : "track-record")) q.set("sort", sort);
  filters.forEach((v, k) => q.set(k, v));
  const s = q.toString();
  return s ? `?${s}` : "";
}

export function MarketplaceExplorer({ initialTab, initialView, initialSort, initialFilters }: { initialTab: Tab; initialView: View; initialSort?: string; initialFilters: Filters }) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [view, setView] = useState<View>(initialView);
  const [devSort, setDevSort] = useState<DevelopmentSort>(initialTab === "developments" && initialSort && initialSort in DEVELOPMENT_SORTS ? (initialSort as DevelopmentSort) : "newest");
  const [opSort, setOpSort] = useState<OperatorSort>(initialTab === "operators" && initialSort && initialSort in OPERATOR_SORTS ? (initialSort as OperatorSort) : "track-record");
  const [f, setF] = useState<Filters>(initialFilters);
  const [panel, setPanel] = useState(false);
  const [near, setNear] = useState<string | null>(null);
  const router = useRouter();
  const preferences = usePreferences();
  // Phones start with the first few results. Larger screens always show them all.
  const [allOnPhone, setAllOnPhone] = useState(false);

  // Links to this same page (the Operators menu item, the footer Map link, Back and
  // Forward) change only the address, not the page. When the address changes to
  // something other than what is on screen, take the tab, view, sort and filters
  // from it again. This adjusts state during render, as React recommends, rather
  // than in an effect.
  const addr = useSearchParams().toString();
  const [seenAddr, setSeenAddr] = useState(addr);
  if (addr !== seenAddr) {
    setSeenAddr(addr);
    const own = toQuery(tab, view, tab === "developments" ? devSort : opSort, f).replace(/^\?/, "");
    if (addr !== own) {
      const p = Object.fromEntries(new URLSearchParams(addr));
      const t = tabFromParams(p);
      setTab(t);
      setView(p.view === "list" || p.view === "map" ? p.view : "grid");
      setDevSort(t === "developments" && p.sort && p.sort in DEVELOPMENT_SORTS ? (p.sort as DevelopmentSort) : "newest");
      setOpSort(t === "operators" && p.sort && p.sort in OPERATOR_SORTS ? (p.sort as OperatorSort) : "track-record");
      setF(filtersFromParams(p));
    }
  }

  const devs = useMemo(() => sortDevelopments(filterDevelopments(f), devSort), [f, devSort]);
  const ops = useMemo(() => sortOperators(filterOperators(f), opSort), [f, opSort]);
  const mapDevs = useMemo(() => (tab === "developments" ? devs : DEVELOPMENTS.filter((d) => ops.some((o) => o.slug === d.operatorSlug))), [tab, devs, ops]);
  const district = postcodeDistrict(f.q);
  const chips = filterChips(f, tab);
  const n = chips.length;
  const count = tab === "developments" ? devs.length : ops.length;
  const counts = useMemo(
    () => ({
      strategies: facetCounts(f, tab, "strategies", STRATEGIES),
      regions: facetCounts(f, tab, "regions", REGIONS),
      propertyTypes: facetCounts(f, tab, "propertyTypes", PROPERTY_TYPES),
      stages: facetCounts(f, tab, "stages", STAGES),
      security: facetCounts(f, tab, "security", SECURITY),
      exits: facetCounts(f, tab, "exits", EXIT_ROUTES),
    }),
    [f, tab],
  );
  const spelling = spellingUsed(f.q);
  const other: Tab = tab === "operators" ? "developments" : "operators";
  const phoneHidden = (i: number) => (i >= PHONE_FIRST && !allOnPhone ? "max-sm:hidden" : undefined);

  useEffect(() => {
    const qs = toQuery(tab, view, tab === "developments" ? devSort : opSort, f);
    // Only when it differs. Writing the same address on load cancelled a menu link
    // pressed just after the page appeared, so the press seemed to do nothing.
    if (window.location.search !== qs) window.history.replaceState(null, "", `/marketplace${qs}`);
  }, [tab, view, devSort, opSort, f]);

  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => setF((p) => ({ ...p, [k]: v }));
  const toggle = (k: (typeof MULTI)[number], v: string) =>
    setF((p) => ({ ...p, [k]: (p[k] as string[]).includes(v) ? (p[k] as string[]).filter((x) => x !== v) : [...(p[k] as string[]), v] }));

  const pick = (c: Category) => {
    setF(categoryFilters(c));
    if (c.tab) setTab(c.tab);
    if (c.sort) {
      setDevSort(c.sort.developments);
      setOpSort(c.sort.operators);
    }
  };
  const mine = mustHaveFilters(preferences);
  const mineOn = tab === "developments" && n > 0 && filterParams(mine).toString() === filterParams(f).toString();
  const chosen = (k: (typeof MULTI)[number]) => f[k].length;
  // The map needs the width, so its filters open over the page at every size.
  const beside = view !== "map";
  const sheet = useSheet(panel, () => setPanel(false));

  return (
    <>
      <div className="border-b border-line bg-paper pb-5">
        <div className="wrap">
          <div className="flex flex-col gap-3 md:flex-row">
            <div role="tablist" aria-label="What to browse" className="flex shrink-0 rounded-xl bg-ink-100 p-1">
              {(["operators", "developments"] as Tab[]).map((t) => (
                <button
                  key={t}
                  role="tab"
                  type="button"
                  aria-selected={tab === t}
                  onClick={() => setTab(t)}
                  className={cx("rounded-lg px-5 font-semibold capitalize transition-colors max-md:h-10 max-md:flex-1", tab === t ? "bg-white text-ink-900 shadow-[var(--shadow-card)]" : "text-ink-700 hover:text-ink-900")}
                >
                  {t}
                </button>
              ))}
            </div>
            <div className="relative flex-1">
              <Search size={20} aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 z-[1] -translate-y-1/2 text-ink-500" />
              <label htmlFor="q" className="sr-only">
                Search by town, postcode, operator or strategy
              </label>
              <SearchBox
                id="q"
                value={f.q}
                tab={tab}
                onType={(q) => set("q", q)}
                onClear={() => set("q", "")}
                onPick={(s) => {
                  // A name opens its page. A kind or a place joins the filters already on.
                  if (s.words) set("q", s.words);
                  else if (s.filters) setF((p) => addFilters(p, s.filters!));
                  else router.push(s.href);
                }}
                placeholder="Try “HMO Nottingham”"
                inputClass="h-14 w-full rounded-xl border border-ink-300 bg-white pl-12 pr-12 text-lg text-ink-900 shadow-[var(--shadow-card)] placeholder:text-ink-500 hover:border-ink-400"
              />
            </div>
          </div>
          <div role="group" aria-label="Quick categories" className="no-scrollbar -mx-5 mt-4 flex gap-2 overflow-x-auto px-5 py-0.5 sm:-mx-8 sm:px-8 lg:mx-0 lg:flex-wrap lg:px-0">
            {CATEGORIES.map((c) => (
              <Quick key={c.key} on={categoryOn(c, tab, f, tab === "developments" ? devSort : opSort)} label={c.label} onClick={() => pick(c)}>
                {c.short}
              </Quick>
            ))}
            <Quick
              on={mineOn}
              onClick={() => {
                setTab("developments");
                setF(mine);
              }}
            >
              Matching my preferences
            </Quick>
          </div>
          {mineOn && (
            <p className="mt-3 text-sm text-ink-700">
              These are the example investor&rsquo;s must-haves until you change them.{" "}
              <Link href="/demo/investor#discover" className="font-medium text-ink-900 underline underline-offset-2">
                Set your own preferences
              </Link>
            </p>
          )}
        </div>
      </div>

      <div className="wrap pb-20">
        {/* Count, sort and view */}
        <div className="sticky top-16 z-20 -mx-5 flex items-center justify-between gap-2.5 border-b border-line bg-white/95 px-5 py-2.5 backdrop-blur sm:-mx-8 sm:px-8">
          <p className="whitespace-nowrap text-ink-600 max-sm:sr-only" aria-live="polite" data-testid="result-count">
            <span className="num font-semibold text-ink-900">{count}</span> {tab === "developments" ? (count === 1 ? "development" : "developments") : count === 1 ? "operator" : "operators"}
          </p>
          <div className="flex min-w-0 items-center gap-2 max-sm:w-full">
            <button type="button" onClick={() => setPanel(true)} className={cx("inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-white px-3 text-sm font-semibold ring-1 ring-inset ring-ink-200 hover:ring-ink-300", beside && "lg:hidden")}>
              <SlidersHorizontal size={16} aria-hidden="true" /> Filters{n ? ` (${n})` : ""}
            </button>
            <label className="sr-only" htmlFor="sort">
              Sort
            </label>
            <select
              id="sort"
              value={tab === "developments" ? devSort : opSort}
              onChange={(e) => (tab === "developments" ? setDevSort(e.target.value as DevelopmentSort) : setOpSort(e.target.value as OperatorSort))}
              className="control min-w-0 max-sm:flex-1 sm:w-auto"
            >
              {Object.entries(tab === "developments" ? DEVELOPMENT_SORTS : OPERATOR_SORTS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <div className="flex shrink-0 rounded-lg bg-paper-2 p-1" role="group" aria-label="Layout">
              {(
                [
                  ["grid", LayoutGrid, "Grid"],
                  ["list", List, "List"],
                  ["map", MapIcon, "Map"],
                ] as const
              ).map(([v, Icon, label]) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={view === v}
                  aria-label={`${label} view`}
                  onClick={() => setView(v)}
                  className={cx("rounded-md p-2 transition", view === v ? "bg-white text-ink-900 shadow-[var(--shadow-card)]" : "text-ink-600 hover:text-ink-900", v === "list" && "max-sm:hidden")}
                >
                  <Icon size={16} aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className={cx("mt-6 grid grid-cols-1 gap-8", beside && "lg:grid-cols-[16.5rem_minmax(0,1fr)]")}>
          {/* Filters: beside the results on large screens. Over the whole screen on a phone. */}
          <div className={cx(panel ? "fixed inset-0 z-50 bg-night/50" : "hidden", beside && "lg:static lg:z-auto lg:block lg:bg-transparent")} onClick={() => setPanel(false)}>
            <aside
              ref={sheet}
              aria-label="Filters"
              onClick={(e) => e.stopPropagation()}
              className={cx("flex h-full flex-col bg-white", panel && "sm:max-w-[26rem] sm:shadow-[var(--shadow-lift)]", beside && "lg:sticky lg:top-[8.5rem] lg:h-auto lg:max-h-[calc(100vh-9.5rem)] lg:max-w-none lg:shadow-none")}
            >
              <div className={cx("flex min-h-14 shrink-0 items-center justify-between border-b border-line px-5", beside && "lg:min-h-10 lg:border-0 lg:px-0")}>
                <h2 className="text-lg font-semibold text-ink-900">Filters</h2>
                <div className="flex items-center gap-2">
                  {n > 0 && (
                    <button type="button" onClick={() => setF(EMPTY_FILTERS)} className="min-h-9 px-2 text-sm font-medium text-teal-700 hover:underline">
                      Clear all
                    </button>
                  )}
                  <button type="button" onClick={() => setPanel(false)} aria-label="Close filters" className={cx("grid size-10 place-items-center rounded-full hover:bg-ink-100", beside && "lg:hidden")}>
                    <X size={20} aria-hidden="true" />
                  </button>
                </div>
              </div>
              <div className={cx("min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6", beside && "lg:px-0 lg:pr-3")}>
            <Group title="Strategy" n={chosen("strategies")} start>
              <Chips options={STRATEGIES} selected={f.strategies} counts={counts.strategies} onToggle={(v) => toggle("strategies", v)} />
            </Group>
            <Group title="Location" n={chosen("regions")} start>
              <Checks options={REGIONS} selected={f.regions} counts={counts.regions} onToggle={(v) => toggle("regions", v)} name="region" />
            </Group>
            {tab === "developments" && (
              <>
                <Group title="Loan size and duration" n={[f.maxMinimum, f.maxDuration, f.minDuration, f.openOnly].filter(Boolean).length} start>
                  <Select
                    label="Smallest loan up to"
                    value={f.maxMinimum}
                    onChange={(v) => set("maxMinimum", v)}
                    options={[
                      [0, "Any amount"],
                      [10_000, "£10,000"],
                      [25_000, "£25,000"],
                      [50_000, "£50,000"],
                    ]}
                  />
                  <Select
                    label="Duration up to"
                    value={f.maxDuration}
                    onChange={(v) => set("maxDuration", v)}
                    options={[
                      [0, "Any length"],
                      [12, "12 months"],
                      [18, "18 months"],
                      [24, "24 months"],
                    ]}
                  />
                  <Select
                    label="Duration from"
                    value={f.minDuration}
                    onChange={(v) => set("minDuration", v)}
                    options={[
                      [0, "Any length"],
                      [6, "6 months"],
                      [9, "9 months"],
                      [12, "12 months"],
                    ]}
                  />
                  <label className="mt-1 flex items-center gap-2 text-sm text-ink-800">
                    <input type="checkbox" checked={f.openOnly} onChange={(e) => set("openOnly", e.target.checked)} className="accent-[var(--color-teal-600)]" />
                    Seeking capital only
                  </label>
                </Group>
                <Group title="Development stage" n={chosen("stages")}>
                  <Chips options={STAGES} selected={f.stages} counts={counts.stages} onToggle={(v) => toggle("stages", v)} />
                </Group>
                <Group title="Borrowing and repayment" n={chosen("exits") + (f.maxLtgdv ? 1 : 0)}>
                  <Select
                    label="Borrowing, as a share of end value"
                    value={f.maxLtgdv}
                    onChange={(v) => set("maxLtgdv", v)}
                    options={[
                      [0, "Any"],
                      [60, "Up to 60%"],
                      [65, "Up to 65%"],
                      [70, "Up to 70%"],
                    ]}
                  />
                  <p className="text-sm text-ink-700">Plans to repay by</p>
                  <Chips options={EXIT_ROUTES} selected={f.exits} counts={counts.exits} onToggle={(v) => toggle("exits", v)} />
                </Group>
                <Group title="Security offered" n={chosen("security")}>
                  <Checks options={SECURITY} selected={f.security} counts={counts.security} onToggle={(v) => toggle("security", v)} name="security" />
                </Group>
              </>
            )}
            <Group title="Property type" n={chosen("propertyTypes")}>
              <Checks options={PROPERTY_TYPES} selected={f.propertyTypes} counts={counts.propertyTypes} onToggle={(v) => toggle("propertyTypes", v)} name="ptype" />
            </Group>
            <Group title="Operator track record" n={[f.minCompleted, f.minYears, f.minRating, f.repayment !== "any", f.verification !== "any"].filter(Boolean).length} start={tab === "operators"}>
              <Select
                label="Completed developments"
                value={f.minCompleted}
                onChange={(v) => set("minCompleted", v)}
                options={[
                  [0, "Any"],
                  [3, "3 or more"],
                  [10, "10 or more"],
                  [20, "20 or more"],
                ]}
              />
              <Select
                label="Years of experience"
                value={f.minYears}
                onChange={(v) => set("minYears", v)}
                options={[
                  [0, "Any"],
                  [3, "3 or more"],
                  [5, "5 or more"],
                  [10, "10 or more"],
                ]}
              />
              <Radios
                legend="Repayment performance"
                name="repayment"
                value={f.repayment}
                onChange={(v) => set("repayment", v as Filters["repayment"])}
                options={[
                  ["any", "Any"],
                  ["no-defaults", "No defaults"],
                  ["all-on-time", "Every loan repaid on time"],
                ]}
              />
              <Radios
                legend="Verification"
                name="verification"
                value={f.verification}
                onChange={(v) => set("verification", v as Filters["verification"])}
                options={[
                  ["any", "Any"],
                  ["fully", "Every check passed"],
                  ["no-flags", "Nothing flagged"],
                ]}
              />
              <Select
                label="Reviews"
                value={f.minRating}
                onChange={(v) => set("minRating", v)}
                options={[
                  [0, "Any rating"],
                  [4, "4 stars and above"],
                  [4.5, "4.5 stars and above"],
                ]}
              />
            </Group>
              </div>
              <div className={cx("shrink-0 border-t border-line bg-white p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]", beside && "lg:hidden")}>
                <button type="button" onClick={() => setPanel(false)} className={buttonClass("primary", "lg", "w-full")}>
                  Show {count} {tab === "developments" ? (count === 1 ? "development" : "developments") : count === 1 ? "operator" : "operators"}
                </button>
              </div>
            </aside>
          </div>

          {/* Results */}
          <section aria-label="Results" className="min-w-0">
          <h2 className="sr-only">Results</h2>
          <div className={cx("mb-3 flex min-h-9 items-center justify-between gap-4", n === 0 && "sm:hidden")}>
            <p aria-hidden="true" className="text-ink-600 sm:hidden">
              <span className="num font-semibold text-ink-900">{count}</span> {count === 1 ? tab.slice(0, -1) : tab}
            </p>
            {n > 0 && <SaveSearch query={searchQuery(f, tab)} />}
          </div>
          {n > 0 && (
            <ul className="mb-5 flex flex-wrap items-center gap-2" aria-label="Filters in use">
              {chips.map((c) => (
                <li key={c.key}>
                  <button type="button" onClick={() => setF(c.without)} className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-paper-2 px-2.5 text-sm text-ink-900 hover:bg-ink-100">
                    <span className="sr-only">Remove filter: </span>
                    {c.label}
                    <X size={14} aria-hidden="true" className="text-ink-500" />
                  </button>
                </li>
              ))}
              <li>
                <button type="button" onClick={() => setF(EMPTY_FILTERS)} className="min-h-9 px-1 text-sm text-ink-600 underline underline-offset-2 hover:text-ink-900">
                  Clear all filters
                </button>
              </li>
            </ul>
          )}
          {spelling && count > 0 && (
            <p data-testid="spelling" className="mb-5 text-ink-700">
              Nothing here is spelt &ldquo;{f.q.trim()}&rdquo;, so these are the results for <span className="font-semibold text-ink-900">{spelling}</span>.
            </p>
          )}
          {count === 0 ? (
            <Nothing f={f} tab={tab} district={district} onPick={setF} other={{ tab: other, count: countResults(f, other), go: () => setTab(other) }} />
          ) : view === "map" ? (
            <SplitMap tab={tab} ops={ops} devs={mapDevs} near={near} onNear={setNear} />
          ) : tab === "developments" ? (
            <ul className={cx("grid gap-5", view === "grid" ? "grid-cols-1 sm:grid-cols-2 xl:grid-cols-3" : "grid-cols-1")}>
              {devs.map((d, i) => (
                <li key={d.slug} className={phoneHidden(i)}>
                  <DevelopmentCard d={d} layout={view === "list" ? "list" : "grid"} priority={i < 3} />
                </li>
              ))}
            </ul>
          ) : (
            <ul className={cx("grid gap-5", view === "grid" ? "grid-cols-1 sm:grid-cols-2 xl:grid-cols-3" : "grid-cols-1")}>
              {ops.map((o, i) => (
                <li key={o.slug} className={phoneHidden(i)}>
                  <OperatorCard o={o} layout={view === "list" ? "list" : "grid"} priority={i < 3} />
                </li>
              ))}
            </ul>
          )}
          {view !== "map" && count > PHONE_FIRST && (
            <button
              type="button"
              aria-expanded={allOnPhone}
              onClick={() => setAllOnPhone((x) => !x)}
              className="mt-6 h-11 w-full rounded-lg bg-white text-sm font-semibold text-ink-900 ring-1 ring-inset ring-line hover:ring-ink-300 sm:hidden"
            >
              {allOnPhone ? `Show the first ${PHONE_FIRST} only` : `Show all ${count} ${tab}`}
            </button>
          )}
          <div className="mt-12">
            <RecentlyViewed />
          </div>
        </section>
      </div>
      <CompareTray kind={tab} />
      </div>
    </>
  );
}

/** While the filters cover the page: Escape closes them, the page behind stays still, and focus goes in and comes back. */
function useSheet(open: boolean, close: () => void) {
  const ref = useRef<HTMLElement>(null);
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    const page = document.documentElement;
    page.style.overflow = "hidden";
    ref.current?.querySelector<HTMLElement>('button[aria-label="Close filters"]')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
      if (e.key !== "Tab" || !ref.current) return;
      const stops = [...ref.current.querySelectorAll<HTMLElement>("button, input, select")].filter((x) => x.offsetParent !== null);
      const last = stops[stops.length - 1];
      if (e.shiftKey && document.activeElement === stops[0]) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        stops[0]?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      page.style.overflow = "";
      document.removeEventListener("keydown", onKey);
      before?.focus();
    };
  }, [open]);
  return ref;
}

function Quick({ on, label, onClick, children }: { on: boolean; label?: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={label}
      onClick={onClick}
      className={cx("h-10 shrink-0 whitespace-nowrap rounded-full px-4 text-[0.9375rem] font-medium ring-1 ring-inset transition-colors", on ? "bg-ink-900 text-white ring-ink-900" : "bg-white text-ink-800 ring-ink-200 hover:ring-ink-400")}
    >
      {children}
    </button>
  );
}

/** Results on the left, the map on the right. Pointing at one lights up the other. */
function SplitMap({ tab, ops, devs, near, onNear }: { tab: Tab; ops: Operator[]; devs: Development[]; near: string | null; onNear: (slug: string | null) => void }) {
  const lit = tab === "developments" ? near : (devs.find((d) => d.slug === near)?.operatorSlug ?? near);
  const pins = devs.filter((d) => d.slug === near || d.operatorSlug === near).map((d) => d.slug);
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-start">
      <UkMap developments={devs} split={{ lit: pins, onPick: onNear }} className="lg:sticky lg:top-[8.5rem] lg:order-last" />
      <ul className="grid gap-3">
        {tab === "developments"
          ? devs.map((d) => <MapRow key={d.slug} d={d} lit={lit === d.slug} onNear={onNear} />)
          : ops.map((o) => <MapRow key={o.slug} o={o} lit={lit === o.slug} onNear={onNear} />)}
      </ul>
    </div>
  );
}

/** Nothing matched. Offers what each single change would bring back, and changes nothing itself. */
function Nothing({ f, tab, district, onPick, other }: { f: Filters; tab: Tab; district: string | null; onPick: (f: Filters) => void; other: { tab: Tab; count: number; go: () => void } }) {
  const ideas = suggestions(f, tab);
  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-white p-6">
      <p className="font-semibold text-ink-900">Nothing matches all of those filters</p>
      <p className="mt-1 text-sm text-ink-700">
        {district ? `Nothing here is in ${district}. Try the town instead, or remove a filter. ` : ""}
        {ideas.length ? "We have not loosened anything for you. Removing one of these would show results:" : "No single filter is the cause, so more than one has to go."}
      </p>
      {ideas.length > 0 && (
        <ul className="mt-3 divide-y divide-line border-y border-line">
          {ideas.map((c) => (
            <li key={c.key}>
              <button type="button" onClick={() => onPick(c.without(f))} className="flex min-h-11 w-full items-center justify-between gap-4 text-left text-sm hover:underline">
                <span className="text-ink-900">Remove &ldquo;{c.label.replace(/[“”]/g, "")}&rdquo;</span>
                <span className="num shrink-0 text-ink-600">
                  {c.count} {c.count === 1 ? "result" : "results"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {other.count > 0 && (
        <p className="mt-4 text-ink-700">
          The same search finds{" "}
          <button type="button" onClick={other.go} className="min-h-9 font-semibold text-ink-900 underline underline-offset-4">
            {other.count} {other.count === 1 ? other.tab.slice(0, -1) : other.tab}
          </button>
          .
        </p>
      )}
    </div>
  );
}

function SaveSearch({ query }: { query: string }) {
  const saved = useSaved().searches.includes(query);
  const [full, setFull] = useState(false);
  return (
    <p className="flex items-center gap-3 text-sm">
      {saved && (
        <Link href="/marketplace/saved" className="text-ink-600 underline underline-offset-2 hover:text-ink-900">
          See saved searches
        </Link>
      )}
      <button type="button" aria-pressed={saved} onClick={() => setFull(toggleSaved("searches", query) === "full")} className="min-h-9 font-medium text-ink-900 underline underline-offset-2">
        {saved ? "Search saved" : "Save this search"}
      </button>
      <span role="status">{full && !saved ? "You have saved 20 searches. Remove one first." : ""}</span>
    </p>
  );
}

/** One foldable set of filters. It says how many are on, and opens by itself while any are. */
function Group({ title, n, start = false, children }: { title: string; n: number; start?: boolean; children: React.ReactNode }) {
  const [choice, setChoice] = useState<boolean | null>(null);
  const open = choice ?? (start || n > 0);
  const id = `g-${title.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <fieldset className="border-b border-line py-1">
      <legend className="sr-only">{title}</legend>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setChoice(!open)} className="flex min-h-11 w-full items-center gap-2 text-left font-semibold text-ink-900">
        {title}
        {n > 0 && (
          <span className="num grid h-5 min-w-5 place-items-center rounded-full bg-ink-900 px-1.5 text-xs font-semibold text-white">
            {n}
            <span className="sr-only"> on</span>
          </span>
        )}
        <ChevronDown size={18} aria-hidden="true" className={cx("ml-auto shrink-0 text-ink-500 transition-transform", open && "rotate-180")} />
      </button>
      <div id={id} hidden={!open} className="pb-4 pt-1">
        <div className="grid gap-2.5">{children}</div>
      </div>
    </fieldset>
  );
}

/** What a choice would leave. Read out after its name, and never a reason to disable it. */
function Count({ id, n, on }: { id: string; n: number; on?: boolean }) {
  return (
    <span id={id} aria-hidden="true" className={cx("num font-normal", on ? "text-white/80" : "text-ink-600")}>
      {n}
      <span className="sr-only">{n === 1 ? " result" : " results"}</span>
    </span>
  );
}

function Chips({ options, selected, counts, onToggle }: { options: readonly string[]; selected: string[]; counts: Record<string, number>; onToggle: (v: string) => void }) {
  const base = useId();
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = selected.includes(o);
        return (
          <button
            key={o}
            type="button"
            aria-pressed={on}
            aria-describedby={`${base}-${o}`.replace(/\s+/g, "-")}
            onClick={() => onToggle(o)}
            className={cx("inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium ring-1 ring-inset transition", on ? "bg-ink-900 text-white ring-ink-900" : counts[o] ? "bg-white text-ink-800 ring-line hover:ring-ink-300" : "bg-white text-ink-600 ring-line hover:ring-ink-300")}
          >
            {o}
            <Count id={`${base}-${o}`.replace(/\s+/g, "-")} n={counts[o]} on={on} />
          </button>
        );
      })}
    </div>
  );
}

function Checks({ options, selected, counts, onToggle, name }: { options: readonly string[]; selected: string[]; counts: Record<string, number>; onToggle: (v: string) => void; name: string }) {
  const base = useId();
  return (
    <div className="grid gap-1.5">
      {options.map((o) => (
        <label key={o} className="flex min-h-7 items-center gap-2 text-sm text-ink-800">
          <input type="checkbox" name={name} aria-describedby={`${base}-${o}`.replace(/\s+/g, "-")} checked={selected.includes(o)} onChange={() => onToggle(o)} className="accent-[var(--color-teal-600)]" />
          <span className={cx("flex-1", !counts[o] && !selected.includes(o) && "text-ink-600")}>{o}</span>
          <Count id={`${base}-${o}`.replace(/\s+/g, "-")} n={counts[o]} />
        </label>
      ))}
    </div>
  );
}

function Select({ label, value, onChange, options }: { label: string; value: number; onChange: (v: number) => void; options: [number, string][] }) {
  const id = `s-${label.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <div className="grid gap-1">
      <label htmlFor={id} className="text-sm text-ink-700">
        {label}
      </label>
      <select id={id} value={value} onChange={(e) => onChange(Number(e.target.value))} className="control">
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </div>
  );
}

function Radios({ legend, name, value, onChange, options }: { legend: string; name: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <fieldset className="grid gap-1.5">
      <legend className="mb-1 text-sm text-ink-700">{legend}</legend>
      {options.map(([v, l]) => (
        <label key={v} className="flex items-center gap-2 text-sm text-ink-800">
          <input type="radio" name={name} value={v} checked={value === v} onChange={() => onChange(v)} className="accent-[var(--color-teal-600)]" />
          {l}
        </label>
      ))}
    </fieldset>
  );
}
