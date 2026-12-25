import type { Metadata } from "next";
import Form from "next/form";
import { Suspense } from "react";
import { PAGE_SIZE } from "@/lib/discover";
import { REGIONS, STRATEGIES } from "@/lib/marketplace/types";
import { firstPicture } from "@/lib/showcase";
import { requireMember } from "@/lib/session";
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
  const page = /^\d{1,3}$/.test(one(p.page)) ? Math.max(1, Number(one(p.page))) : 1;
  const { data, error } = await supabase.rpc("search_operators", { p_q: q, p_regions: region ? [region] : [], p_strategies: strategy ? [strategy] : [], p_sort: sort, p_page: page });
  const { data: pictures } = data?.length ? await supabase.rpc("operator_pictures_for", { p_operator_ids: data.map((o) => o.id), p_listing_ids: [] }) : { data: [] };
  const total = data?.[0]?.total ?? 0;
  const href = (n: number) => `/app/discover/operators?${new URLSearchParams(Object.entries({ q, region, strategy, sort: sort === "name" ? "" : sort, page: n > 1 ? String(n) : "" }).filter(([, v]) => v))}`;
  return (
    <div className="grid gap-5">
      {sandbox && <Notice title="Test login">You are seeing other test logins. Every person here is made up.</Notice>}
      <Notice>Operators here were accepted as members after identity, business and experience checks. We did not check their finances or the projects listed here, and this is not a recommendation. Areas, kinds of project and past projects are the operator&apos;s own words. Operators add their own portraits, and we have not checked who they show.</Notice>
      <Card>
        <Form action="/app/discover/operators" key={href(1)} aria-label="Search operators" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_auto] lg:items-end">
          <div className="grid gap-1.5 text-sm font-semibold">
            <label htmlFor="q">Search</label>
            <input id="q" name="q" type="search" maxLength={80} defaultValue={q} placeholder="Name, company or town" className="control" />
          </div>
          <Select label="Area" name="region" value={region} options={REGIONS} placeholder="Any area" />
          <Select label="Kind of project" name="strategy" value={strategy} options={STRATEGIES} placeholder="Any kind" />
          <Select label="Order" name="sort" value={sort} options={ORDERS} />
          <Button type="submit">Show operators</Button>
        </Form>
      </Card>
      {error ? (
        <Notice kind="warn">Operators could not be loaded. Please try again.</Notice>
      ) : (
        <>
          <p role="status" className="text-sm font-semibold text-ink-900">{`${total} ${total === 1 ? "operator" : "operators"}`}</p>
          {data?.length ? (
            <ul className="grid gap-4 md:grid-cols-2 [&>*]:min-w-0" aria-label="Operators">
              {data.map((o) => (
                <li key={o.id}>
                  <OperatorCard operator={o} portrait={firstPicture(pictures, { operator: o.id, kind: "portrait" })} />
                </li>
              ))}
            </ul>
          ) : (
            <Card className="text-center text-sm text-ink-700">{q || region || strategy ? "No approved operator fits. Try a wider search." : "No operators are approved yet."}</Card>
          )}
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
