import type { Metadata } from "next";
import Form from "next/form";
import { Suspense } from "react";
import { COMPARE_MAX, PAGE_SIZE, RECORD_FILTERS, idList } from "@/lib/discover";
import { REGIONS, STRATEGIES } from "@/lib/marketplace/types";
import { firstPicture } from "@/lib/showcase";
import { requireMember } from "@/lib/session";
import { CompareTray } from "@/components/compare-table";
import { discoverGate } from "@/components/discover-gate";
import { OperatorCard, Pages } from "@/components/found-projects";
import { Button, Card, Notice, PageHeader, PageSkeleton, Select } from "@/components/ui";

export const metadata: Metadata = { title: "Operators" };

const ORDERS = [
  { key: "name", label: "Name" },
  { key: "open", label: "Most open projects" },
  { key: "past", label: "Most past projects listed" },
] as const;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

async function Content({ searchParams }: Pick<PageProps<"/app/discover/operators">, "searchParams">) {
  const p = await searchParams;
  const { supabase, ctx } = await requireMember("/app/discover/operators");
  const { blocked, sandbox } = await discoverGate(supabase, ctx);
  if (blocked) return blocked;
  const q = one(p.q).trim().slice(0, 80);
  const region = REGIONS.find((r) => r === one(p.region)) ?? "";
  const strategy = STRATEGIES.find((s) => s === one(p.strategy)) ?? "";
  const sort = ORDERS.find((o) => o.key === one(p.sort))?.key ?? "name";
  const record = RECORD_FILTERS.find((r) => r.key === one(p.record))?.key ?? "";
  const compare = idList(p.compare, COMPARE_MAX);
  const page = /^\d{1,3}$/.test(one(p.page)) ? Math.max(1, Number(one(p.page))) : 1;
  const { data, error } = await supabase.rpc("search_operators", { p_q: q, p_regions: region ? [region] : [], p_strategies: strategy ? [strategy] : [], p_sort: sort, p_page: page, p_record: record || "any" });
  const ids = (data ?? []).map((o) => o.id);
  const [{ data: pictures }, { data: records, error: noRecords }] = ids.length
    ? await Promise.all([supabase.rpc("operator_pictures_for", { p_operator_ids: ids, p_listing_ids: [] }), supabase.rpc("operator_records", { p_ids: ids })])
    : [{ data: [] }, { data: [], error: null }];
  const total = data?.[0]?.total ?? 0;
  const href = (n: number, chosen = compare) => `/app/discover/operators?${new URLSearchParams(Object.entries({ q, region, strategy, record, sort: sort === "name" ? "" : sort, page: n > 1 ? String(n) : "", compare: chosen.join(",") }).filter(([, v]) => v))}`;
  return (
    <div className="grid gap-5">
      {sandbox && <Notice title="Test login">You are seeing other test logins. Every person here is made up.</Notice>}
      <Notice>Operators here were accepted as members after identity, business and experience checks. We did not check their finances or the projects listed here, and this is not a recommendation. Loan records come from what operators and investors typed in: we have not checked bank records, an operator may not have recorded every loan, and choosing by loan record is not a safety check. You could lose some or all of the money you lend, so get independent advice. Areas, kinds of project and past projects are the operator&apos;s own words. Operators add their own portraits, and we have not checked who they show.</Notice>
      <Card>
        <Form action="/app/discover/operators" key={href(1)} aria-label="Search operators" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:items-end">
          {compare.length > 0 && <input type="hidden" name="compare" value={compare.join(",")} />}
          <div className="grid gap-1.5 text-sm font-semibold">
            <label htmlFor="q">Search</label>
            <input id="q" name="q" type="search" maxLength={80} defaultValue={q} placeholder="Name, company or town" className="control" />
          </div>
          <Select label="Area" name="region" value={region} options={REGIONS} placeholder="Any area" />
          <Select label="Kind of project" name="strategy" value={strategy} options={STRATEGIES} placeholder="Any kind" />
          <Select label="Loan record" name="record" value={record} options={RECORD_FILTERS} placeholder="Any record" />
          <Select label="Order" name="sort" value={sort} options={ORDERS} />
          <Button type="submit">Show operators</Button>
        </Form>
      </Card>
      {error ? (
        <Notice kind="warn">Operators could not be loaded. Please try again.</Notice>
      ) : (
        <>
          <p role="status" className="text-sm font-semibold text-ink-900">{`${total} ${total === 1 ? "operator" : "operators"}`}</p>
          {noRecords && <Notice kind="warn">Loan records could not be loaded, so none are shown here. Do not read this as no problems. Please try again.</Notice>}
          {data?.length ? (
            <ul className="grid gap-4 md:grid-cols-2 [&>*]:min-w-0" aria-label="Operators">
              {data.map((o) => {
                const on = compare.includes(o.id);
                const next = on ? compare.filter((x) => x !== o.id) : [...compare, o.id];
                return (
                  <li key={o.id}>
                    <OperatorCard operator={o} record={records?.find((r) => r.id === o.id)} portrait={firstPicture(pictures, { operator: o.id, kind: "portrait" })} compare={on || compare.length < COMPARE_MAX ? { on, href: href(page, next) } : undefined} />
                  </li>
                );
              })}
            </ul>
          ) : (
            <Card className="text-center text-sm text-ink-700">{q || region || strategy || record ? "No approved operator fits. Try a wider search." : "No operators are approved yet."}</Card>
          )}
          <CompareTray count={compare.length} most={COMPARE_MAX} clearHref={href(page, [])} compareHref={`/app/discover/operators/compare?ids=${compare.join(",")}`} />
          <Pages page={page} total={total} size={PAGE_SIZE} href={href} />
        </>
      )}
    </div>
  );
}

export default function OperatorsPage({ searchParams }: PageProps<"/app/discover/operators">) {
  return (
    <>
      <PageHeader title="Operators" sub="Operators who are members. Save one to hear when they publish a new project." />
      <Suspense fallback={<PageSkeleton />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}
