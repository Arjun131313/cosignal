import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, FileText, Link2, ShieldCheck } from "lucide-react";
import { PublicPage } from "@/components/site-chrome";
import { AudienceHero, MilestoneProof, NextStep, PageH2, PointList } from "@/components/audience";
import { JourneySteps, LiveVersusDemo } from "@/components/proposition";

export const metadata: Metadata = {
  title: "For property operators",
  description: "Record the loans you have agreed privately and build a track record where every figure says how it is known. We never hold or move money.",
};

const BENEFITS = [
  { icon: ShieldCheck, t: "A record your lenders confirm", d: "A loan counts as confirmed only when your investor agrees. Delays and disputes stay on it, which is what makes the good parts believable." },
  { icon: Link2, t: "One link to share", d: "Send your track record to a signed-in member instead of a pile of PDFs." },
  { icon: CalendarClock, t: "Every repayment date in one place", d: "See what is due next, and add the dates to your own calendar." },
  { icon: FileText, t: "Updates your lenders can follow", d: "Post progress and photos on each project. You can correct an update, but not delete it." },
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
      </AudienceHero>

      <section aria-labelledby="h-how" className="border-y border-line bg-paper py-12 lg:py-20">
        <div className="wrap">
          <PageH2 id="h-how">How it works</PageH2>
          <JourneySteps />
        </div>
      </section>

      <section aria-labelledby="benefits" className="wrap py-12 lg:py-20">
        <PageH2 id="benefits">What you get</PageH2>
        <PointList items={BENEFITS} />
      </section>

      <section id="today" aria-labelledby="h-live" className="wrap scroll-mt-20 pb-12 lg:pb-20">
        <PageH2 id="h-live">What works today</PageH2>
        <LiveVersusDemo />
        <p className="mt-6 max-w-3xl text-ink-600">
          £40 a month for the first 50 operators, for as long as they stay. No commission.{" "}
          <Link href="/pricing" className="font-semibold text-ink-900 underline underline-offset-4">
            See pricing
          </Link>
          . We never hold or move money: you agree each loan privately, with your own solicitors. Investors&rsquo; capital is at risk, and they should take independent advice before lending.
        </p>
      </section>
      <NextStep href="/demo/operator" label="Try it as an operator" text="See it with a made-up developer's projects. No account needed." />
    </PublicPage>
  );
}
