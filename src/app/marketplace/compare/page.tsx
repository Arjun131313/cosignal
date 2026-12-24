import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { PublicPage } from "@/components/site-chrome";
import { CompareView } from "@/components/market/saved-views";

export const metadata: Metadata = {
  title: "Compare operators (demonstration)",
  description: "Compare fictional property operators side by side, with every figure marked as self-reported, confirmed by both sides or independently verified.",
};

export default function ComparePage() {
  return (
    <PublicPage>
      <div className="wrap py-8">
        <Link href="/marketplace?tab=operators" className="inline-flex items-center gap-1 text-sm text-ink-600 hover:text-ink-900">
          <ChevronLeft size={16} aria-hidden="true" /> All operators
        </Link>
        <h1 className="mt-3 font-display text-[2rem] leading-tight text-ink-900 sm:text-[2.5rem]">Compare operators</h1>
        <p className="mt-2 max-w-2xl text-ink-700">
          Side by side, with each figure split by how we know it. Bold marks the highest count in a row. Shares such as “13 of 14” are never marked, because a few loans say little. Not a recommendation.
        </p>
        <div className="mt-8">
          <h2 className="sr-only">Operators side by side</h2>
          <CompareView />
        </div>
      </div>
    </PublicPage>
  );
}
