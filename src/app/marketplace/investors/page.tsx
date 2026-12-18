import type { Metadata } from "next";
import { Suspense } from "react";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { InvestorDirectory } from "@/components/market/investor-directory";
import { PageSkeleton } from "@/components/ui";

export const metadata: Metadata = {
  title: "Investor profiles (demonstration)",
  description: "Fictional, anonymous capital investor profiles that operators can browse. Investors choose whether to appear.",
};

export default function InvestorProfilesPage() {
  return (
    <PublicPage>
      <PublicHero title="Find capital investors" eyebrow="For operators · demonstration">
        <p>
          Anonymous profiles of capital investors who chose to be found: what they are interested in, where, for how long, and which checks they have
          passed. Never a name, documents, balances or how much they might lend.
        </p>
      </PublicHero>
      <div className="mx-auto max-w-7xl px-6 pb-16">
        <Suspense fallback={<PageSkeleton label="Loading profiles" />}>
          <InvestorDirectory />
        </Suspense>
      </div>
    </PublicPage>
  );
}
