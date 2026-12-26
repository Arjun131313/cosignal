import type { Metadata } from "next";
import Link from "next/link";
import { TRIAL_DAYS } from "@/lib/pricing";
import { PublicPage } from "@/components/site-chrome";
import { AudienceHero, MilestoneProof, PageH2 } from "@/components/audience";
import { AllBenefits } from "@/components/benefits";
import { EmailListLink } from "@/components/email-list";
import { LiveVersusDemo, Rows } from "@/components/proposition";

export const metadata: Metadata = {
  title: "For property operators",
  description: "Record the loans you have agreed privately and build a track record where every figure says how it is known. We never hold or move money.",
};

const MOMENTS = [
  { t: "A new lender asks what you have done before", d: "Send a link to your track record. Another member can open it and see which loans your past lenders confirmed. Delays and disputes are on it too." },
  { t: "Your lenders want to know how the job is going", d: "Post progress and photos on the project. If you get something wrong, add a correction and your first wording stays above it." },
  { t: "You have three repayments due in the spring", d: "They are in one list, soonest first, and you can add them to your own calendar." },
  { t: "The refinance is running late", d: "Ask for more time on the record. Your lender accepts or refuses, and the original date stays where it was. This does not change your loan agreement, so put any new date in writing between you." },
];

export default function ForOperatorsPage() {
  return (
    <PublicPage>
      <AudienceHero
        title="Show private investors a track record they can check."
        primary={{ href: "/demo/operator", label: "Try it as an operator" }}
        secondary={{ href: "/sign-up", label: "Join with an invitation" }}
        photo="reno-scaffold"
        proof={
          <MilestoneProof
            title="Works started"
            loan="Loan L-1042, Fernhollow Homes Ltd (fictional)"
            op="Confirmed, 28 November 2026"
            inv={null}
            status="It turns green, and counts, only when your investor confirms it too."
          />
        }
      >
        <p>For developers, landlords and renovators who borrow privately. Keep one record of each loan that you and your lender both confirm.</p>
        <EmailListLink side="operator" />
      </AudienceHero>

      <section aria-labelledby="moments" className="border-t border-line">
        <div className="wrap py-12 lg:py-20">
          <PageH2 id="moments">When you would use it</PageH2>
          <Rows items={MOMENTS} />
        </div>
      </section>

      <section aria-labelledby="benefits" className="border-t border-line bg-paper py-12 lg:py-20">
        <div className="wrap">
          <PageH2 id="benefits">What you get as an operator</PageH2>
          <AllBenefits side="operator" />
        </div>
      </section>

      <section id="today" aria-labelledby="h-live" className="wrap scroll-mt-20 pb-14 pt-12 lg:pb-24 lg:pt-20">
        <PageH2 id="h-live">What works today</PageH2>
        <LiveVersusDemo />
        <p className="mt-8 max-w-3xl text-ink-700">
          £40 a month before any VAT for the first 50 operators, for as long as they stay subscribed. The first {TRIAL_DAYS} days will be free, and you can cancel at any time. Nobody is charged during the test version.{" "}
          <Link href="/pricing" className="font-semibold text-ink-900 underline underline-offset-4">
            See pricing
          </Link>
          . We never hold or move money: you agree each loan privately, with your own solicitors. Investors&rsquo; capital is at risk, and they should take independent advice before lending.
        </p>
      </section>
    </PublicPage>
  );
}
