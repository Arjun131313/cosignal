import type { Metadata } from "next";
import { BadgeCheck, EyeOff, KeyRound, ScrollText } from "lucide-react";
import { PublicPage } from "@/components/site-chrome";
import { AudienceHero, DemoLinks, MilestoneProof, PageH2, PointList } from "@/components/audience";
import { JourneySteps, LiveVersusDemo } from "@/components/proposition";
import { PROPOSITION } from "@/lib/proposition";

export const metadata: Metadata = {
  title: "For capital investors",
  description: "Look into property operators and their developments, and see how each part of a track record is known. Capital lent is at risk.",
};

const POINTS = [
  {
    icon: BadgeCheck,
    t: "Check before you talk",
    d: "Each operator's borrowing and repayments are split into self-reported, confirmed by both sides and independently verified. Nothing is blended.",
  },
  {
    icon: KeyRound,
    t: "Nothing counts until you confirm it",
    d: "Once you lend, a milestone is complete only when you and the operator both confirm it. If you disagree, it shows as disputed.",
  },
  {
    icon: ScrollText,
    t: "A permanent history",
    d: "Every confirmation, delay and dispute is kept, with who said it and when. Neither side can edit or delete an entry.",
  },
  {
    icon: EyeOff,
    t: "Your details stay yours",
    d: "Operators see only that a check passed, never your documents, balances or account details.",
  },
];

export default function ForInvestorsPage() {
  return (
    <PublicPage>
      <AudienceHero
        title="Find property operators and check their records."
        primary={{ href: "/sign-up", label: "Join with an invitation" }}
        secondary={{ href: "/marketplace", label: "Explore the marketplace" }}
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
        <p>{PROPOSITION.short} Free for capital investors.</p>
      </AudienceHero>

      <section aria-labelledby="h-how" className="border-y border-line bg-paper py-16 lg:py-24">
        <div className="wrap">
          <PageH2 id="h-how">How it works</PageH2>
          <JourneySteps />
        </div>
      </section>

      <section aria-labelledby="points" className="wrap py-16 lg:py-24">
        <PageH2 id="points">What you get</PageH2>
        <PointList items={POINTS} />
      </section>

      <section aria-labelledby="h-demo" className="wrap pb-16 lg:pb-24">
        <PageH2 id="h-demo" sub="Every person, company and figure in it is made up.">
          Look around the demonstration
        </PageH2>
        <DemoLinks
          items={[
            { href: "/demo/investor", title: "The investor dashboard", text: "Loans, repayment dates, messages and documents in one place." },
            { href: "/marketplace/operators/fernhollow", title: "An operator's profile", text: "Repayments, a late one, reviews and what each check covered." },
            { href: "/marketplace", title: "The marketplace", text: "Filter by strategy, location, track record and checks." },
            { href: "/demo/join", title: "The checks we plan to add", text: "Try joining, with simulated identity and proof of funds. We do not ask for either today." },
          ]}
        />
      </section>

      <section aria-labelledby="h-live" className="wrap pb-16 lg:pb-24">
        <PageH2 id="h-live">What works today</PageH2>
        <LiveVersusDemo />
      </section>

      <section className="border-t border-line bg-paper">
        <div className="wrap py-16 lg:py-24">
          <h2 className="font-display text-[1.9rem] leading-[1.08] sm:text-[2.4rem]">What we never do</h2>
          <ul className="mt-5 grid gap-3 text-ink-700 md:grid-cols-2">
            <li>We never hold or move money, and we do not collect repayments.</li>
            <li>We do not set interest rates, check credit or say whether a loan is suitable for you.</li>
            <li>We take no commission and no completion fees, and nobody can pay for a better score.</li>
            <li>A good track record does not mean future loans will be repaid. You can lose some or all of the money you lend.</li>
          </ul>
          <p className="mt-6 text-sm text-ink-500">Get independent legal and financial advice before lending.</p>
        </div>
      </section>
    </PublicPage>
  );
}
