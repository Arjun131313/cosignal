import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PublicPage } from "@/components/site-chrome";
import { MarketplaceExplorer, type Tab, type View } from "@/components/market/explorer";
import { EvidenceLegend } from "@/components/market/primitives";
import { PageSkeleton } from "@/components/ui";
import { filtersFromParams, paramOne } from "@/lib/marketplace";

export const metadata: Metadata = {
  title: "Marketplace (demonstration)",
  description: "Browse fictional property operators and developments by strategy, location, track record and verification.",
};

export default function MarketplacePage(props: PageProps<"/marketplace">) {
  return (
    <PublicPage>
      <section className="border-b border-line bg-white">
        <div className="wrap flex flex-col gap-6 py-8 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="font-display text-[2rem] leading-tight text-ink-900 sm:text-[2.5rem]">Browse projects and the people behind them</h1>
            <p className="mt-2 max-w-2xl text-lg text-ink-600">Pick a project to see its costs, its risks and who runs it. All made up.</p>
            <EvidenceLegend className="mt-4" />
          </div>
          <p className="flex gap-5 text-sm font-medium">
            <Link href="/marketplace/saved" className="underline underline-offset-4">
              Saved
            </Link>
            <Link href="/marketplace/compare" className="underline underline-offset-4">
              Compare operators
            </Link>
          </p>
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
