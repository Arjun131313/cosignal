import type { Metadata } from "next";
import { Suspense } from "react";
import { PublicPage } from "@/components/site-chrome";
import { MarketplaceExplorer, type Tab, type View } from "@/components/market/explorer";
import { EvidenceLegend } from "@/components/market/primitives";
import { PageSkeleton } from "@/components/ui";
import { DEVELOPMENTS, OPERATORS, compactPounds, filtersFromParams, paramOne } from "@/lib/marketplace";

export const metadata: Metadata = {
  title: "Marketplace (demonstration)",
  description: "Browse fictional property operators and developments by strategy, location, track record and verification.",
};

export default function MarketplacePage(props: PageProps<"/marketplace">) {
  const open = DEVELOPMENTS.filter((d) => d.status === "Seeking capital");
  return (
    <PublicPage>
      <section className="border-b border-line bg-white">
        <div className="wrap flex flex-col gap-6 py-8 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="font-display text-[2rem] leading-tight text-ink-900 sm:text-[2.5rem]">Browse developments and the operators behind them</h1>
            <p className="mt-2 max-w-2xl text-ink-700">
              Filter developments and operators by strategy, location, track record and checks. Every figure says how we know it.
            </p>
            <EvidenceLegend className="mt-4" />
          </div>
          <dl className="grid grid-cols-[auto_auto_auto] justify-start gap-8 text-sm">
            <div>
              <dt className="whitespace-nowrap text-ink-500">Operators</dt>
              <dd className="num font-display text-2xl text-ink-900">{OPERATORS.length}</dd>
            </div>
            <div>
              <dt className="whitespace-nowrap text-ink-500">Developments</dt>
              <dd className="num font-display text-2xl text-ink-900">{DEVELOPMENTS.length}</dd>
            </div>
            <div>
              <dt className="whitespace-nowrap text-ink-500">Seeking funding</dt>
              <dd className="num font-display text-2xl text-ink-900">{compactPounds(open.reduce((s, d) => s + d.fundingRequired, 0))}</dd>
            </div>
          </dl>
        </div>
      </section>
      <Suspense fallback={<PageSkeleton label="Loading the marketplace" />}>
        <Explorer searchParams={props.searchParams} />
      </Suspense>
    </PublicPage>
  );
}

async function Explorer({ searchParams }: { searchParams: PageProps<"/marketplace">["searchParams"] }) {
  const p = await searchParams;
  const tab: Tab = paramOne(p, "tab") === "operators" ? "operators" : "developments";
  const v = paramOne(p, "view");
  const view: View = v === "list" || v === "map" ? v : "grid";
  return <MarketplaceExplorer initialTab={tab} initialView={view} initialSort={paramOne(p, "sort")} initialFilters={filtersFromParams(p)} />;
}
