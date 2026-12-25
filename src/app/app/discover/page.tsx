import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { X } from "lucide-react";
import { COMPARE_MAX, LIST_FILTERS, NUMBER_FILTERS, PAGE_SIZE, SORTS, describeSearch, readSearch, searchChips, searchHref, type Search } from "@/lib/discover";
import { REGIONS } from "@/lib/marketplace/types";
import { firstPicture } from "@/lib/showcase";
import { requireMember } from "@/lib/session";
import { ActionForm } from "@/components/action-form";
import { DiscoverNotices, discoverGate } from "@/components/discover-gate";
import { Pages, ProjectCard } from "@/components/found-projects";
import { RegionMap } from "@/components/region-map";
import { Button, Card, Field, Notice, PageHeader, PageSkeleton, Select, buttonClass } from "@/components/ui";
import { saveSearchAction } from "./actions";

export const metadata: Metadata = { title: "Projects" };

function Filters({ search, places }: { search: Search; places: string[] }) {
  const { filters: f } = search;
  const inside = searchChips(f).filter((c) => !["q", "matching"].includes(c.key)).length;
  return (
    <Form action="/app/discover" key={searchHref(search)} aria-label="Search projects" className="grid gap-4">
      {search.compare.length > 0 && <input type="hidden" name="compare" value={search.compare.join(",")} />}
      {f.saved && <input type="hidden" name="saved" value="1" />}
      <div className="grid gap-4 sm:grid-cols-[1fr_16rem_auto] sm:items-end">
        <div className="grid gap-1.5 text-sm font-semibold">
          <label htmlFor="q">Search</label>
          <input id="q" name="q" type="search" maxLength={80} defaultValue={f.q} list="places" placeholder="Town, operator or title" className="control" />
          <datalist id="places">
            {places.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
        </div>
        <Select label="Order" name="sort" value={search.sort} options={SORTS} />
        <Button type="submit">Show projects</Button>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="matching" value="1" defaultChecked={f.matching} className="h-4 w-4 accent-ink-900" />
        Only projects that fit what I look for
      </label>
      <details className="fold">
        <summary>{inside ? `More filters (${inside} in use)` : "More filters"}</summary>
        <div className="mt-4 grid gap-6 md:grid-cols-2">
          {Object.entries(LIST_FILTERS).map(([key, { label, options }]) => (
            <fieldset key={key}>
              <legend className="text-sm font-semibold">{label}</legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {options.map((o) => (
                  <label key={o} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" name={key} value={o} defaultChecked={f[key as keyof typeof LIST_FILTERS]?.includes(o)} className="h-4 w-4 accent-ink-900" />
                    {o}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          <div className="grid gap-4 sm:grid-cols-2 md:col-span-2 lg:grid-cols-4">
            {Object.entries(NUMBER_FILTERS).map(([key, { label }]) => (
              <Field key={key} label={label} name={key} inputMode="numeric" defaultValue={f[key as keyof typeof NUMBER_FILTERS]?.toString()} />
            ))}
          </div>
        </div>
        <Button type="submit" className="mt-5">
          Show projects
        </Button>
      </details>
    </Form>
  );
}

async function Content({ searchParams }: Pick<PageProps<"/app/discover">, "searchParams">) {
  const search = readSearch(await searchParams);
  const { supabase, ctx } = await requireMember("/app/discover");
  const { blocked, sandbox } = await discoverGate(supabase, ctx);
  if (blocked) return blocked;
  const { filters, sort, page, compare } = search;
  const [{ data: found, error }, { data: every }, { data: wishes }] = await Promise.all([
    supabase.rpc("search_listings", { p_filters: filters, p_sort: sort, p_page: page }),
    supabase.rpc("live_listings"),
    supabase.from("investor_preferences").select("ref").maybeSingle(),
  ]);
  const total = found?.[0]?.total ?? 0;
  // Adds one to a site-wide total. What was searched for, and by whom, is not kept.
  if (!error && page === 1) await supabase.rpc("count_use", { p_name: total ? "search" : "search_empty" });
  const { data: pictures } = found?.length ? await supabase.rpc("operator_pictures_for", { p_operator_ids: [], p_listing_ids: found.map((l) => l.id) }) : { data: [] };
  const areas = REGIONS.map((region) => {
    const on = Boolean(filters.regions?.includes(region));
    const rest = on ? filters.regions!.filter((r) => r !== region) : [...(filters.regions ?? []), region];
    return { region, on, count: every?.filter((l) => l.region === region).length ?? 0, href: searchHref({ filters: { ...filters, regions: rest.length ? rest : undefined }, sort, compare }) };
  }).filter((a) => a.count || a.on);
  const chips = searchChips(filters);
  // "Saved by you" cannot be part of a saved search: something new is never saved already.
  const lasting = { ...filters, saved: undefined };
  const places = [...new Set((every ?? []).flatMap((l) => [l.town, l.company_name ?? l.operator_name]))].filter(Boolean).sort().slice(0, 100);
  // eslint-disable-next-line react-hooks/purity -- a server page, drawn once for each request
  const now = Date.now();
  return (
    <div className="grid gap-5">
      <DiscoverNotices sandbox={sandbox} />
      <Card>
        <Filters search={search} places={places} />
      </Card>
      {areas.length > 0 && (
        <Card>
          <details className="fold">
            <summary>Choose areas on a map</summary>
            <p className="mb-3 mt-3 text-sm text-ink-700">Every published project you can see, whatever other filters are on. Operators give a town and an area, never a street, so the map shows areas only. Press one to add it to your search, and again to take it off.</p>
            <RegionMap areas={areas} />
          </details>
        </Card>
      )}
      {!wishes && (
        <p className="text-sm text-ink-700">
          <Link href="/app/preferences" className="font-semibold underline underline-offset-4">
            Say what you look for
          </Link>{" "}
          and each project will show what fits and what does not.
        </p>
      )}
      {chips.length > 0 && (
        <ul className="flex flex-wrap items-center gap-2" aria-label="Filters in use">
          {chips.map((c) => (
            <li key={c.key}>
              <Link href={searchHref({ filters: c.without, sort, compare })} className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-line bg-white px-3 text-sm text-ink-900 hover:bg-paper">
                <span className="sr-only">Remove </span>
                {c.label}
                <X size={14} aria-hidden="true" />
              </Link>
            </li>
          ))}
          <li>
            <Link href={searchHref({ sort, compare })} className="inline-flex min-h-8 items-center px-1 text-sm font-semibold text-ink-700 underline underline-offset-4">
              Clear all
            </Link>
          </li>
        </ul>
      )}
      {error ? (
        <Notice kind="warn">Projects could not be loaded. Please try again.</Notice>
      ) : (
        <>
          <p role="status" className="text-sm font-semibold text-ink-900">{`${total} ${total === 1 ? "project" : "projects"}`}</p>
          {found?.length ? (
            <ul className="grid gap-4 md:grid-cols-2 [&>*]:min-w-0" aria-label="Projects">
              {found.map((l) => {
                const on = compare.includes(l.id);
                const next = on ? compare.filter((x) => x !== l.id) : [...compare, l.id];
                return (
                  <li key={l.id}>
                    <ProjectCard project={l} now={now} picture={firstPicture(pictures, { listing: l.id })} compare={on || compare.length < COMPARE_MAX ? { on, href: searchHref({ ...search, compare: next }) } : undefined} />
                  </li>
                );
              })}
            </ul>
          ) : (
            <Card className="text-center">
              <p className="font-semibold text-ink-900">{chips.length ? "Nothing fits all of these filters" : "No projects are published right now"}</p>
              <p className="mt-1 text-sm text-ink-700">
                {chips.length ? "Take one off above, or save this search with alerts on and we will tell you when a new project fits." : "Save an empty search below with alerts on and we will tell you when one is."}
              </p>
            </Card>
          )}
          <Pages page={page} total={total} size={PAGE_SIZE} href={(n) => searchHref({ ...search, page: n })} />
        </>
      )}
      <Card>
        <details className="fold">
          <summary>Save this search</summary>
          <p className="mt-3 text-sm text-ink-700">{describeSearch(lasting)}</p>
          <ActionForm action={saveSearchAction} label="Save this search" className="mt-3 max-w-md">
            <input type="hidden" name="search" value={searchHref({ filters: lasting }).split("?")[1] ?? ""} />
            <Field label="Name" name="name" />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="alert" defaultChecked className="h-4 w-4 accent-ink-900" />
              Tell me when a new project fits
            </label>
            <div>
              <Button type="submit" variant="secondary">
                Save search
              </Button>
            </div>
          </ActionForm>
        </details>
      </Card>
      {compare.length > 0 && (
        <div role="region" aria-label="Comparing" className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-line bg-white p-3 shadow-lg max-lg:bottom-20">
          <p className="text-sm font-semibold text-ink-900">{`${compare.length} of ${COMPARE_MAX} chosen to compare`}</p>
          <div className="flex gap-2">
            <Link href={searchHref({ filters, sort, page })} scroll={false} className={buttonClass("ghost", "sm")}>
              Clear
            </Link>
            <Link href={`/app/discover/compare?ids=${compare.join(",")}`} className={buttonClass("primary", "sm")}>
              Compare
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

export default function DiscoverPage({ searchParams }: PageProps<"/app/discover">) {
  return (
    <>
      <PageHeader title="Projects" sub="Projects operators have listed. Staff read each one before it is published. They do not check its figures or assess the project or its risk." />
      <Suspense fallback={<PageSkeleton />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}
