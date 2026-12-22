import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, FileText, Link2, Search, ShieldCheck } from "lucide-react";
import { PublicPage } from "@/components/site-chrome";
import { AudienceHero, DemoLinks, MilestoneProof, PageH2, PointList } from "@/components/audience";
import { DashboardPreview } from "@/components/dashboard-preview";
import { JourneySteps, LiveVersusDemo } from "@/components/proposition";
import { PROPOSITION } from "@/lib/proposition";

export const metadata: Metadata = {
  title: "For property operators",
  description: "Record the loans you have agreed privately and build a track record where every figure says how it is known. We never hold or move money.",
};

const BENEFITS = [
  {
    icon: ShieldCheck,
    t: "A record your investors have signed off",
    d: "A loan counts as confirmed only when the investor confirms it too. Anything you enter alone is labelled as self-reported.",
  },
  {
    icon: Search,
    t: "Be found by investors who can check you",
    d: "Your profile and developments sit in the marketplace, with every figure tagged by its evidence. In the demonstration today.",
  },
  {
    icon: Link2,
    t: "One link to share",
    d: "Share your track record with signed-in members instead of a pile of PDFs.",
  },
  {
    icon: CalendarClock,
    t: "Keep repayment dates in view",
    d: "A calendar of every loan you have outstanding, and a file that adds each due date to your own calendar app, with a reminder 14 days before. Download it again if dates change. Monthly reports too.",
  },
  {
    icon: FileText,
    t: "Updates investors can follow",
    d: "Post construction updates on each project for the investors on the loan. You can correct an update, but nobody can delete it.",
  },
];

export default function ForOperatorsPage() {
  return (
    <PublicPage>
      <AudienceHero
        title="Show private investors a track record they can check."
        primary={{ href: "/sign-up", label: "Join with an invitation" }}
        secondary={{ href: "/marketplace/operators/fernhollow", label: "See an example profile" }}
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
        <p>{PROPOSITION.short}</p>
      </AudienceHero>

      <section aria-labelledby="h-how" className="border-y border-line bg-paper py-16 lg:py-24">
        <div className="wrap">
          <PageH2 id="h-how">How it works</PageH2>
          <JourneySteps />
        </div>
      </section>

      <section aria-labelledby="h-dash" className="wrap pt-16 lg:pt-24">
        <PageH2 id="h-dash" sub="What you have repaid, what is due next and how each figure was confirmed.">
          Your repayments in one place
        </PageH2>
        <DashboardPreview />
      </section>

      <section aria-labelledby="benefits" className="wrap py-16 lg:py-24">
        <PageH2 id="benefits">What you get</PageH2>
        <PointList items={BENEFITS} />
      </section>

      <section aria-labelledby="h-demo" className="wrap pb-16 lg:pb-24">
        <PageH2 id="h-demo" sub="Every person, company and figure in it is made up.">
          Look around the demonstration
        </PageH2>
        <DemoLinks
          items={[
            { href: "/demo/operator", title: "The operator dashboard", text: "Developments, enquiries, updates and repayments due." },
            { href: "/demo/list", title: "List a development", text: "Fill in the costs and see the listing investors would see." },
            { href: "/marketplace/investors", title: "Investor profiles", text: "Fictional investors who chose to be found, by what they look for." },
            { href: "/demo/join", title: "The sign-up checks", text: "Try joining, with simulated company checks and the identity and reference checks we plan to add." },
          ]}
        />
      </section>

      <section className="border-y border-line bg-white">
        <div className="wrap grid gap-8 py-14 md:grid-cols-[1fr_1fr]">
          <div>
            <h2 className="font-display text-[1.6rem] leading-tight">Honest by design</h2>
            <p className="mt-3 text-ink-700">
              Your profile shows what you entered alone separately from what your investors confirmed. Delays and disputes stay on it. That is what makes
              the good parts believable.
            </p>
          </div>
          <div>
            <h2 className="font-display text-[1.6rem] leading-tight">£40 a month, kept for founders</h2>
            <p className="mt-3 text-ink-700">
              The first 50 operators pay £40 a month for as long as they stay. No commission, no completion fees and no paying for a better score.{" "}
              <Link href="/pricing" className="font-semibold text-ink-900 underline underline-offset-2">
                See pricing
              </Link>
              .
            </p>
          </div>
        </div>
      </section>

      <section id="today" aria-labelledby="h-live" className="wrap scroll-mt-20 py-14">
        <h2 id="h-live" className="mb-5 font-display text-[1.6rem] leading-tight">
          What works today
        </h2>
        <LiveVersusDemo />
        <p className="mt-5 max-w-3xl text-sm text-ink-500">
          Any loan is agreed privately between you and the investor, with your own solicitors. We never hold or move money, and we take no
          commission or completion fees. Investors’ capital is at risk, and they should take independent advice before lending.
        </p>
      </section>
    </PublicPage>
  );
}
