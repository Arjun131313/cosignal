import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, FileText, Link2, Search, ShieldCheck } from "lucide-react";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { DashboardPreview } from "@/components/dashboard-preview";
import { JourneySteps, LiveVersusDemo } from "@/components/proposition";
import { buttonClass } from "@/components/ui";
import { PROPOSITION } from "@/lib/proposition";

export const metadata: Metadata = { title: "For property operators" };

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
    t: "Never lose track of a repayment date",
    d: "A calendar of every loan you have outstanding, with reminders before each one is due and monthly reports.",
  },
  {
    icon: FileText,
    t: "Updates investors can confirm",
    d: "Post construction updates on each project. Investors on the loan confirm or query them, and they stay on the record.",
  },
];

export default function ForOperatorsPage() {
  return (
    <PublicPage>
      <PublicHero
        title="Show private investors a track record they can check."
        aside={
          <div className="flex flex-wrap gap-3 lg:justify-end">
            <Link href="/demo/join" className={buttonClass("secondary")}>
              Try the sign-up checks
            </Link>
            <Link href="/sign-up" className={buttonClass("primary")}>
              Join as a founding operator
            </Link>
          </div>
        }
      >
        <p>{PROPOSITION.short}</p>
        <p className="mt-3">
          <Link href="/marketplace/operators/fernhollow" className="font-semibold text-ink-900 underline underline-offset-2">
            See an example operator profile
          </Link>
          {" · "}
          <Link href="/demo/operator" className="font-semibold text-ink-900 underline underline-offset-2">
            See the operator dashboard
          </Link>
          {" · "}
          <Link href="/demo/list" className="font-semibold text-ink-900 underline underline-offset-2">
            List a development
          </Link>
          {" · "}
          <Link href="/marketplace/investors" className="font-semibold text-ink-900 underline underline-offset-2">
            Browse investor profiles
          </Link>
        </p>
      </PublicHero>

      <section aria-labelledby="h-how" className="mx-auto max-w-6xl px-6 pb-14">
        <h2 id="h-how" className="mb-5 font-display text-[1.6rem] leading-tight">
          How it works
        </h2>
        <JourneySteps />
      </section>

      <section className="mx-auto max-w-6xl px-6">
        <DashboardPreview />
      </section>

      <section aria-labelledby="benefits" className="mx-auto max-w-6xl px-6 py-16">
        <h2 id="benefits" className="font-display text-[1.95rem] leading-tight">
          What you get
        </h2>
        <ul className="mt-8 grid gap-x-10 gap-y-8 md:grid-cols-2">
          {BENEFITS.map((b) => (
            <li key={b.t} className="flex gap-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-line bg-white text-ink-900">
                <b.icon size={20} aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-semibold text-ink-900">{b.t}</h3>
                <p className="mt-1 text-ink-700">{b.d}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="border-y border-line bg-white">
        <div className="mx-auto grid max-w-6xl gap-8 px-6 py-14 md:grid-cols-[1fr_1fr]">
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

      <section aria-labelledby="h-live" className="mx-auto max-w-6xl px-6 py-14">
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
