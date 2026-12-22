import { BETA_NOTE } from "@/lib/proposition";
import type { Metadata } from "next";
import Link from "next/link";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { DemoRecord } from "@/components/demo-record";
import { buttonClass } from "@/components/ui";

export const metadata: Metadata = {
  title: "Try the demo",
  description: "Try a fictional loan record as both sides and see how a step counts only when the operator and the investor each confirm it.",
};

export default function DemoPage() {
  return (
    <PublicPage>
      <PublicHero title="Try a loan record, no account needed">
        <p>
          This is a fictional loan between an operator and an investor. Switch sides and press the buttons to see how a step only turns green once
          both of you confirm it, and how a dispute or delay stays in the history.
        </p>
      </PublicHero>
      <section className="wrap pb-16">
        <DemoRecord />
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
