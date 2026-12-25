import { BETA_NOTE } from "@/lib/proposition";
import type { Metadata } from "next";
import Link from "next/link";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { Suspense } from "react";
import { DemoLoan, DemoRecord } from "@/components/demo-record";
import { buttonClass } from "@/components/ui";

export const metadata: Metadata = {
  title: "Try a loan record",
  description: "Try a fictional loan record as both sides and see how a step counts only when the operator and the investor each confirm it.",
};

export default function DemoPage() {
  return (
    <PublicPage>
      <PublicHero title="Try a loan record, no account needed">
        <p>
          An example loan between an operator and an investor. Press Confirm and watch a step turn green once both sides agree. Then switch sides and try a dispute.
        </p>
      </PublicHero>
      <section className="wrap pb-16">
        <Suspense fallback={<DemoRecord />}>
          <DemoLoan />
        </Suspense>
        <div className="mt-10 flex flex-col gap-4 border-t border-line pt-8 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-xl text-ink-700">
            Real records work the same way, except each side signs in separately, and neither side can delete an entry. We never hold or move money. {BETA_NOTE}
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/sample-profile" className={buttonClass("secondary")}>
              See a sample track record
            </Link>
            <Link href="/sign-up" className={buttonClass("primary")}>
              Join with an invitation
            </Link>
          </div>
        </div>
      </section>
    </PublicPage>
  );
}
