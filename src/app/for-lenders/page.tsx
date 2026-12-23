import type { Metadata } from "next";
import { BadgeCheck, EyeOff, KeyRound, ScrollText } from "lucide-react";
import { PublicPage } from "@/components/site-chrome";
import { AudienceHero, MilestoneProof, NextStep, PageH2, PointList } from "@/components/audience";
import { JourneySteps, LiveVersusDemo } from "@/components/proposition";

export const metadata: Metadata = {
  title: "For capital investors",
  description: "Look into property operators and their developments, and see how each part of a track record is known. Capital lent is at risk.",
};

const POINTS = [
  { icon: BadgeCheck, t: "See where each figure comes from", d: "Every figure says whether the operator typed it in or both sides confirmed it. Checking loans against documents is planned." },
  { icon: KeyRound, t: "Nothing counts without you", d: "Once you lend, a step is complete only when you confirm it too. If you disagree, it shows as disputed." },
  { icon: ScrollText, t: "Bad news stays", d: "Late payments, defaults and disputes stay on the record. An operator cannot delete them." },
  { icon: EyeOff, t: "Your details stay private", d: "Operators never see your balances, documents or account details." },
];

export default function ForInvestorsPage() {
  return (
    <PublicPage>
      <AudienceHero
        title="Find property operators and check their records."
        primary={{ href: "/demo/investor", label: "Try it as an investor" }}
        secondary={{ href: "/sign-up", label: "Join with an invitation" }}
        photo="living-window"
        proof={
          <MilestoneProof
            title="Capital repaid"
            loan="Loan L-0987, Fernhollow Homes Ltd (fictional)"
            op="Confirmed, 26 June 2026"
            inv="Confirmed, 26 June 2026"
            status="Both sides confirmed it, so it counts towards the operator's record."
          />
        }
      >
        <p>For people who lend their own money to property projects. See what was repaid, what was late and what both sides confirmed. Browsing operators is a demonstration today. Free for investors.</p>
      </AudienceHero>

      <section aria-labelledby="h-how" className="border-y border-line bg-paper py-12 lg:py-20">
        <div className="wrap">
          <PageH2 id="h-how">How it works</PageH2>
          <JourneySteps />
        </div>
      </section>

      <section aria-labelledby="points" className="wrap py-12 lg:py-20">
        <PageH2 id="points">What you get</PageH2>
        <PointList items={POINTS} />
      </section>

      <section aria-labelledby="h-live" className="wrap pb-12 lg:pb-20">
        <PageH2 id="h-live">What works today</PageH2>
        <LiveVersusDemo />
        <p className="mt-6 max-w-3xl text-ink-600">
          You can lose some or all of the money you lend, and a good track record does not mean future loans will be repaid. We do not check credit, set interest rates or say whether a loan suits you. Get
          independent legal and financial advice before lending.
        </p>
      </section>
      <NextStep href="/demo/investor" label="Try it as an investor" text="See it with a made-up investor's loans. No account needed." />
    </PublicPage>
  );
}
