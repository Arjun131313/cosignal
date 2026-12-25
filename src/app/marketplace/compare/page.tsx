import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft } from "lucide-react";
import { PublicPage } from "@/components/site-chrome";
import { CompareView } from "@/components/market/compare-view";
import { PageSkeleton } from "@/components/ui";

export const metadata: Metadata = {
  title: "Compare (demonstration)",
  description: "Compare fictional property operators or developments side by side, with each repayment figure split by how it is known.",
};

export default function ComparePage() {
  return (
    <PublicPage>
      <div className="wrap py-8">
        <Link href="/marketplace" className="inline-flex items-center gap-1 text-sm text-ink-600 hover:text-ink-900">
          <ChevronLeft size={16} aria-hidden="true" /> Marketplace
        </Link>
        <h1 className="mt-3 font-display text-[2rem] leading-tight text-ink-900 sm:text-[2.5rem]">Compare side by side</h1>
        <p className="mt-2 max-w-2xl text-ink-700">
          We do not pick a winner. A few loans say little, so 13 of 14 repaid on time is not clearly better than 24 of 26. Past repayment does not predict future repayment. Every operator and project here is fictional.
        </p>
        <div className="mt-6">
          <Suspense fallback={<PageSkeleton label="Loading the comparison" />}>
            <CompareView />
          </Suspense>
        </div>
      </div>
    </PublicPage>
  );
}
