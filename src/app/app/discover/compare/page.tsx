import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import type { FoundListingRow } from "@/lib/database.types";
import { COMPARE_MAX, FIT_LABEL, borrowingPercent, explainFit, idList } from "@/lib/discover";
import { formatPounds } from "@/lib/format";
import { rowToDraft } from "@/lib/listings";
import { draftDownside } from "@/lib/marketplace/listing-draft";
import { requireMember } from "@/lib/session";
import { DiscoverNotices, discoverGate } from "@/components/discover-gate";
import { CompareTable } from "@/components/compare-table";
import { Card, Notice, PageHeader, PageSkeleton, buttonClass } from "@/components/ui";
import { PrintButton } from "@/components/print-button";

export const metadata: Metadata = { title: "Compare projects" };

const afterFall = (l: FoundListingRow) => {
  const row = draftDownside(rowToDraft(l))?.rows.find((r) => r.fall === 0.2);
  return row ? `${row.surplus < 0 ? "Short by " : ""}${formatPounds(Math.abs(row.surplus))}${row.surplus < 0 ? "" : " left"}` : "Not given";
};

const ROWS: [label: string, value: (l: FoundListingRow) => string][] = [
  ["Operator", (l) => l.company_name ?? l.operator_name],
  ["Area", (l) => [l.town, l.region].filter(Boolean).join(", ")],
  ["Strategy", (l) => l.strategy ?? "Not given"],
  ["Property type", (l) => l.property_type ?? "Not given"],
  ["Stage", (l) => l.stage],
  ["Funding sought", (l) => formatPounds(l.funding_sought)],
  ["Smallest loan", (l) => formatPounds(l.smallest_loan)],
  ["Loan length", (l) => `${l.duration_months} months`],
  ["Security offered", (l) => l.security],
  ["Borrowing, of finished value", (l) => (borrowingPercent(l) === null ? "Not given" : `${borrowingPercent(l)}%`)],
  ["Operator's own money", (l) => formatPounds(l.operator_contribution)],
  ["Plans to repay by", (l) => l.exit_route],
  ["After repaying principal, if the finished value falls 20%", afterFall],
  ["Past projects the operator lists", (l) => String(l.operator_projects)],
  ["What you look for", (l) => (l.fit === "none" ? "Nothing set" : FIT_LABEL[l.fit])],
  ["What does not fit", (l) => (l.fit === "none" ? "Not compared" : explainFit(l).gaps.join(" ") || "Nothing you asked for is missed")],
];

async function Content({ searchParams }: Pick<PageProps<"/app/discover/compare">, "searchParams">) {
  const ids = idList((await searchParams).ids, COMPARE_MAX);
  const { supabase, ctx } = await requireMember("/app/discover/compare");
  const { blocked, sandbox } = await discoverGate(supabase, ctx);
  if (blocked) return blocked;
  const { data, error } = ids.length ? await supabase.rpc("search_listings", { p_ids: ids }) : { data: [], error: null };
  if (error) return <Notice kind="warn">Projects could not be loaded. Please try again.</Notice>;
  const found = ids.flatMap((id) => data?.find((l) => l.id === id) ?? []);
  const gone = ids.length - found.length;
  if (found.length >= 2) await supabase.rpc("count_use", { p_name: "compared" });
  if (found.length < 2)
    return (
      <Card className="text-center">
        <p className="font-semibold text-ink-900">Choose at least two projects</p>
        <p className="mt-1 text-sm text-ink-700">{gone ? "Something you chose is no longer available." : "Press Compare on up to four projects."}</p>
        <Link href="/app/discover" className={buttonClass("primary", "md", "mt-4")}>
          See projects
        </Link>
      </Card>
    );
  return (
    <div className="grid gap-5">
      <DiscoverNotices sandbox={sandbox} />
      {gone > 0 && <Notice kind="warn">{gone === 1 ? "One project you chose is" : `${gone} projects you chose are`} no longer available, so not shown.</Notice>}
      <p className="text-sm text-ink-700">Rows with different answers are marked “Differs”. To keep this comparison, save the projects and put them on a shortlist.</p>
      <CompareTable
        corner="Self-reported"
        columns={found.map((l) => ({ id: l.id, name: l.title, href: `/app/discover/${l.id}`, removeHref: `/app/discover/compare?ids=${found.filter((x) => x.id !== l.id).map((x) => x.id).join(",")}` }))}
        rows={ROWS.map(([label, value]) => [label, found.map(value)])}
      />
      <p className="text-xs text-ink-500">Worked out from the operators&apos; own figures. Interest, fees and delays are left out. Not a forecast. You could lose some or all of the money you lend. Get independent legal and financial advice first.</p>
      <div className="flex flex-wrap gap-2 print:hidden">
        <PrintButton />
        <Link href={`/app/discover?compare=${found.map((l) => l.id).join(",")}`} className={buttonClass("secondary")}>
          {found.length < COMPARE_MAX ? "Add another project" : "Back to projects"}
        </Link>
      </div>
    </div>
  );
}

export default function ComparePage({ searchParams }: PageProps<"/app/discover/compare">) {
  return (
    <>
      <PageHeader title="Compare projects" sub="Up to four, side by side." />
      <Suspense fallback={<PageSkeleton />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}
