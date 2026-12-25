import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { COMPARE_MAX, OPERATOR_ROWS, idList } from "@/lib/discover";
import { requireMember } from "@/lib/session";
import { CompareTable } from "@/components/compare-table";
import { discoverGate } from "@/components/discover-gate";
import { PrintButton } from "@/components/print-button";
import { Card, Notice, PageHeader, PageSkeleton, buttonClass } from "@/components/ui";

export const metadata: Metadata = { title: "Compare operators" };

async function Content({ searchParams }: Pick<PageProps<"/app/discover/operators/compare">, "searchParams">) {
  const ids = idList((await searchParams).ids, COMPARE_MAX);
  const { supabase, ctx } = await requireMember("/app/discover/operators/compare");
  const { blocked, sandbox } = await discoverGate(supabase, ctx);
  if (blocked) return blocked;
  const [{ data: operators, error }, { data: records, error: noRecords }] = ids.length
    ? await Promise.all([supabase.rpc("search_operators", { p_ids: ids }), supabase.rpc("operator_records", { p_ids: ids })])
    : [{ data: [], error: null }, { data: [], error: null }];
  // Never a table with the records missing: that would read as "no problems".
  if (error || noRecords) return <Notice kind="warn">Operators could not be loaded. Please try again.</Notice>;
  const found = ids.flatMap((id) => {
    const operator = operators?.find((o) => o.id === id);
    const record = records?.find((r) => r.id === id);
    return operator && record ? [{ operator, record }] : [];
  });
  const gone = ids.length - found.length;
  const others = (id: string) => found.flatMap((f) => (f.operator.id === id ? [] : [f.operator.id])).join(",");
  if (found.length < 2)
    return (
      <Card className="text-center">
        <p className="font-semibold text-ink-900">Choose at least two operators</p>
        <p className="mt-1 text-sm text-ink-700">{gone ? "Someone you chose is no longer available." : "Press Compare on up to four operators."}</p>
        <Link href="/app/discover/operators" className={buttonClass("primary", "md", "mt-4")}>
          See operators
        </Link>
      </Card>
    );
  await supabase.rpc("count_use", { p_name: "compared" });
  return (
    <div className="grid gap-5">
      {sandbox && <Notice title="Test login">You are seeing other test logins. Every person here is made up.</Notice>}
      <Notice>Loan figures come from what operators and investors typed in, and we have not checked them against bank records or loan documents. The rest is the operator&apos;s own words, except company names and investor reviews. This is not a recommendation. Get independent legal and financial advice.</Notice>
      {gone > 0 && <Notice kind="warn">{gone === 1 ? "One operator you chose is" : `${gone} operators you chose are`} no longer available, so not shown.</Notice>}
      <p className="text-sm text-ink-700">Rows with different answers are marked “Differs”. Late, overdue, delayed and disputed loans, settled or not, count from everything recorded, whether or not both sides confirmed it.</p>
      <CompareTable
        corner="From loan records and what each operator wrote"
        columns={found.map(({ operator: o }) => ({ id: o.id, name: o.full_name ?? "Operator", href: `/operators/${o.id}`, removeHref: `/app/discover/operators/compare?ids=${others(o.id)}` }))}
        rows={OPERATOR_ROWS.map(([label, value]) => [label, found.map(value)])}
      />
      <p className="text-xs text-ink-500">An operator may not have recorded every loan. We have not checked bank records. Past loans do not show how a new one will go, and this is not a recommendation. You could lose some or all of the money you lend.</p>
      <div className="flex flex-wrap gap-2 print:hidden">
        <PrintButton />
        <Link href={`/app/discover/operators?compare=${found.map((f) => f.operator.id).join(",")}`} className={buttonClass("secondary")}>
          {found.length < COMPARE_MAX ? "Add another operator" : "Back to operators"}
        </Link>
      </div>
    </div>
  );
}

export default function CompareOperatorsPage({ searchParams }: PageProps<"/app/discover/operators/compare">) {
  return (
    <>
      <PageHeader title="Compare operators" sub="Up to four, side by side." />
      <Suspense fallback={<PageSkeleton />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}
