"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { LayoutGrid, List, Map as MapIcon, Search, SlidersHorizontal, X } from "lucide-react";
import {
  DEVELOPMENTS,
  DEVELOPMENT_SORTS,
  EMPTY_FILTERS,
  OPERATORS,
  OPERATOR_SORTS,
  PROPERTY_TYPES,
  REGIONS,
  SECURITY,
  STAGES,
  STRATEGIES,
  activeFilterCount,
  filterDevelopments,
  filterOperators,
  sortDevelopments,
  sortOperators,
  filterParams,
  filtersFromParams,
  postcodeDistrict,
  MULTI_FILTERS as MULTI,
  type DevelopmentSort,
  type Filters,
  type OperatorSort,
} from "@/lib/marketplace";
import { DevelopmentCard, OperatorCard } from "./cards";
import { UkMap } from "./uk-map";
import { CompareTray } from "./actions";
import { cx } from "../ui";

export type Tab = "developments" | "operators";
export type View = "grid" | "list" | "map";

/** How many results a phone shows before "Show all". */
const PHONE_FIRST = 6;

const NAMES = Object.fromEntries(OPERATORS.map((o) => [o.slug, o.company]));

function toQuery(tab: Tab, view: View, sort: string, f: Filters): string {
  const filters = filterParams(f);
  const q = new URLSearchParams();
  if (tab !== "developments") q.set("tab", tab);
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
      const t: Tab = p.tab === "operators" ? "operators" : "developments";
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
  const n = activeFilterCount(f);
  const count = tab === "developments" ? devs.length : ops.length;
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

  return (
    <div className="wrap pb-24">
      {/* Tabs, count, sort and view */}
      <div className="sticky top-16 z-20 -mx-5 flex flex-wrap items-center justify-between gap-2.5 border-b border-line bg-white/95 px-5 py-2.5 backdrop-blur sm:-mx-8 sm:px-8">
        <div role="tablist" aria-label="What to browse" className="flex rounded-lg bg-paper-2 p-1 max-sm:w-full">
          {(["developments", "operators"] as Tab[]).map((t) => (
            <button
              key={t}
              role="tab"
              type="button"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={cx("rounded-md px-4 py-1.5 text-sm font-semibold capitalize transition-colors max-sm:flex-1", tab === t ? "bg-white text-ink-900 shadow-[var(--shadow-card)]" : "text-ink-700 hover:text-ink-900")}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="flex min-w-0 items-center gap-2 max-sm:w-full">
          <button type="button" onClick={() => setPanel(true)} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-white px-3 text-sm font-semibold ring-1 ring-inset ring-line hover:ring-ink-300 lg:hidden">
            <SlidersHorizontal size={15} aria-hidden="true" /> Filters{n ? ` (${n})` : ""}
          </button>
          <label className="sr-only" htmlFor="sort">
            Sort
          </label>
          <select
            id="sort"
            value={tab === "developments" ? devSort : opSort}
            onChange={(e) => (tab === "developments" ? setDevSort(e.target.value as DevelopmentSort) : setOpSort(e.target.value as OperatorSort))}
            className="h-9 min-w-0 rounded-lg max-sm:flex-1 border-0 bg-white px-3 text-sm ring-1 ring-inset ring-line"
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
                className={cx("rounded p-1.5 transition", view === v ? "bg-white text-ink-900 shadow-[var(--shadow-card)]" : "text-ink-600 hover:text-ink-900")}
              >
                <Icon size={16} aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[16.5rem_minmax(0,1fr)]">
        {/* Filters: a sidebar on large screens, a sheet on small ones. */}
        <div className={cx(panel ? "fixed inset-0 z-50 bg-night/50 lg:static lg:bg-transparent" : "hidden lg:block")} onClick={() => setPanel(false)}>
          <aside
            aria-label="Filters"
            onClick={(e) => e.stopPropagation()}
            className={cx(
              "overflow-y-auto bg-white lg:sticky lg:top-[8.5rem] lg:max-h-[calc(100vh-9.5rem)] lg:pr-3 lg:bg-transparent",
              panel && "absolute inset-y-0 left-0 w-[min(88vw,22rem)] p-5 shadow-[var(--shadow-lift)] lg:static lg:w-auto lg:p-0 lg:shadow-none",
            )}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-semibold text-ink-900">Filters</h2>
              <div className="flex items-center gap-2">
                {n > 0 && (
                  <button type="button" onClick={() => setF(EMPTY_FILTERS)} className="text-sm font-medium text-brick-600 hover:underline">
                    Clear all
                  </button>
                )}
                <button type="button" onClick={() => setPanel(false)} aria-label="Close filters" className="rounded-full p-1 hover:bg-ink-100 lg:hidden">
                  <X size={18} aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="relative">
              <Search size={15} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
              <label htmlFor="q" className="sr-only">
                Search by town, postcode, operator or strategy
              </label>
              <input
                id="q"
                type="search"
                value={f.q}
                onChange={(e) => set("q", e.target.value)}
                placeholder="Town, postcode or operator"
                className="h-10 w-full rounded-md border-0 bg-white pl-9 pr-3 text-sm ring-1 ring-inset ring-line focus:ring-ink-400"
              />
            </div>

            <Group title="Strategy">
              <Chips options={STRATEGIES} selected={f.strategies} onToggle={(v) => toggle("strategies", v)} />
            </Group>
            <Group title="Location">
              <Checks options={REGIONS} selected={f.regions} onToggle={(v) => toggle("regions", v)} name="region" />
            </Group>
            {tab === "developments" && (
              <>
                <Group title="Loan size and duration">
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
                    <input type="checkbox" checked={f.openOnly} onChange={(e) => set("openOnly", e.target.checked)} className="accent-[var(--color-ink-900)]" />
                    Seeking capital only
                  </label>
                </Group>
                <Group title="Development stage">
                  <Chips options={STAGES} selected={f.stages} onToggle={(v) => toggle("stages", v)} />
                </Group>
                <Group title="Security offered">
                  <Checks options={SECURITY} selected={f.security} onToggle={(v) => toggle("security", v)} name="security" />
                </Group>
              </>
            )}
            <Group title="Property type">
              <Checks options={PROPERTY_TYPES} selected={f.propertyTypes} onToggle={(v) => toggle("propertyTypes", v)} name="ptype" />
            </Group>
            <Group title="Operator track record">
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
            <button type="button" onClick={() => setPanel(false)} className="mt-6 h-11 w-full rounded-md bg-ink-900 text-sm font-semibold text-white lg:hidden">
              Show {count} results
            </button>
          </aside>
        </div>

        {/* Results */}
        <section aria-label="Results" className="min-w-0">
          <h2 className="sr-only">Results</h2>
          <p className="mb-4 text-sm text-ink-600" aria-live="polite" data-testid="result-count">
            <span className="num font-semibold text-ink-900">{count}</span> {tab === "developments" ? (count === 1 ? "development" : "developments") : count === 1 ? "operator" : "operators"}
          </p>
          {count === 0 ? (
            <div className="rounded-[var(--radius-card)] border border-dashed border-ink-300 bg-white p-10 text-center">
              <p className="font-semibold text-ink-900">Nothing matches those filters</p>
              <p className="mt-1 text-sm text-ink-600">{district ? `Nothing here is in ${district}. Try the town instead, or remove a filter.` : "Try removing a filter or two."}</p>
              <button type="button" onClick={() => setF(EMPTY_FILTERS)} className="mt-4 rounded-md bg-ink-900 px-4 py-2 text-sm font-semibold text-white">
                Clear all filters
              </button>
            </div>
          ) : view === "map" ? (
            <UkMap developments={mapDevs} />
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
                  <OperatorCard o={o} layout={view === "list" ? "list" : "grid"} />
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
        </section>
      </div>
      <CompareTray names={NAMES} />
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="mt-5 border-t border-line pt-4">
      <legend className="sr-only">{title}</legend>
      <p aria-hidden="true" className="mb-2.5 text-xs font-semibold text-ink-500">
        {title}
      </p>
      <div className="grid gap-2">{children}</div>
    </fieldset>
  );
}

function Chips({ options, selected, onToggle }: { options: readonly string[]; selected: string[]; onToggle: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = selected.includes(o);
        return (
          <button
            key={o}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(o)}
            className={cx("rounded-md px-2.5 py-1 text-xs font-medium ring-1 ring-inset transition", on ? "bg-ink-900 text-white ring-ink-900" : "bg-white text-ink-800 ring-line hover:ring-ink-300")}
          >
            {o}
          </button>
        );
      })}
    </div>
  );
}

function Checks({ options, selected, onToggle, name }: { options: readonly string[]; selected: string[]; onToggle: (v: string) => void; name: string }) {
  return (
    <div className="grid gap-1.5">
      {options.map((o) => (
        <label key={o} className="flex items-center gap-2 text-sm text-ink-800">
          <input type="checkbox" name={name} checked={selected.includes(o)} onChange={() => onToggle(o)} className="accent-[var(--color-ink-900)]" />
          {o}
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
      <select id={id} value={value} onChange={(e) => onChange(Number(e.target.value))} className="h-9 rounded-lg border-0 bg-white px-2.5 text-sm ring-1 ring-inset ring-line">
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
          <input type="radio" name={name} value={v} checked={value === v} onChange={() => onChange(v)} className="accent-[var(--color-ink-900)]" />
          {l}
        </label>
      ))}
    </fieldset>
  );
}
