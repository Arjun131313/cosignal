import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PublicPage } from "@/components/site-chrome";
import { MarketplaceExplorer, type Tab, type View } from "@/components/market/explorer";
import { PageSkeleton } from "@/components/ui";
import { filtersFromParams, paramOne, tabFromParams } from "@/lib/marketplace";

export const metadata: Metadata = {
  title: "Marketplace (demonstration)",
  description: "Browse fictional property operators and developments by strategy, location, track record and verification.",
};

export default function MarketplacePage(props: PageProps<"/marketplace">) {
  return (
    <PublicPage>
      <section className="bg-paper">
        <div className="wrap flex flex-wrap items-end justify-between gap-x-8 gap-y-3 pb-5 pt-7 sm:pt-10">
          <div>
            <h1 className="font-display text-[2rem] leading-[1.1] text-ink-900 sm:text-[2.75rem]">Find the people behind the projects</h1>
            <p className="mt-2 max-w-2xl text-lg text-ink-600 max-sm:hidden">See who runs each development, what they have built and whether their loans were repaid on time.</p>
          </div>
          <p className="flex gap-5 font-medium max-lg:hidden">
            <Link href="/marketplace/saved" className="underline decoration-ink-300 underline-offset-4 hover:decoration-ink-900">
              Shortlist
            </Link>
            <Link href="/marketplace/compare" className="underline decoration-ink-300 underline-offset-4 hover:decoration-ink-900">
              Compare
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
  const tab: Tab = tabFromParams(p);
  const v = paramOne(p, "view");
  const view: View = v === "list" || v === "map" ? v : "grid";
  return <MarketplaceExplorer initialTab={tab} initialView={view} initialSort={paramOne(p, "sort")} initialFilters={filtersFromParams(p)} />;
}
