import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, FileText, Link2, Search, ShieldCheck } from "lucide-react";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { DashboardPreview } from "@/components/dashboard-preview";
import { buttonClass } from "@/components/ui";

export const metadata: Metadata = { title: "For property operators" };

const BENEFITS = [
  {
    icon: ShieldCheck,
    t: "A record your lenders have signed off",
    d: "A loan counts as confirmed only when the lender confirms it too. Anything you enter alone is labelled as self-reported.",
    now: true,
  },
  {
    icon: Link2,
    t: "One link to share",
    d: "Share a link to your track record with people you choose, instead of a pile of PDFs.",
    now: false,
  },
  {
    icon: CalendarClock,
    t: "Never lose track of a repayment date",
    d: "A dashboard and calendar of every loan you have outstanding, with reminders before each one is due.",
    now: false,
  },
  {
    icon: Search,
    t: "Discovery: finding lenders (not live, only if lawful)",
    d: "Lenders could find you by your confirmed record. It stays switched off unless a written legal assessment says it can be done lawfully.",
    now: false,
    tagInTitle: true,
  },
  {
    icon: FileText,
    t: "Monthly updates written for you",
    d: "A short report for each lender on the milestones reached that month, drawn from what you have both confirmed.",
    now: false,
  },
];

export default function ForOperatorsPage() {
  return (
    <PublicPage>
      <PublicHero
        title="Keep a track record your lenders have confirmed."
        aside={
          <div className="flex flex-wrap gap-3 lg:justify-end">
            <Link href="/sample-profile" className={buttonClass("secondary")}>
              See a sample profile
            </Link>
            <Link href="/sign-up" className={buttonClass("primary")}>
              Join as a founding operator
            </Link>
          </div>
        }
      >
        <p>
          Keep one clear history of the loans you have taken, with each step confirmed by you and the lender. It grows with every loan you
          record, and you decide who sees it.
        </p>
      </PublicHero>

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
                <h3 className="font-semibold text-ink-900">
                  {b.t} {!b.now && !("tagInTitle" in b) && <span className="ml-1 text-xs font-normal text-ink-500">(coming)</span>}
                </h3>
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
              Your profile shows what you entered alone separately from what your lenders confirmed. Delays and disputes stay on it. That is what makes
              the good parts believable.
            </p>
          </div>
          <div>
            <h2 className="font-display text-[1.6rem] leading-tight">£40 a month, kept for founders</h2>
            <p className="mt-3 text-ink-700">
              The first 50 operators pay £40 a month for as long as they stay. No commission and no fees linked to any loan.{" "}
              <Link href="/pricing" className="font-semibold text-ink-900 underline underline-offset-2">
                See pricing
              </Link>
              .
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-14">
        <p className="max-w-3xl text-sm text-ink-500">
          Today we do not find you lenders, list your projects or arrange finance. Finding lenders and raising finance through the site is{" "}
          <Link href="/discover" className="font-semibold text-ink-900 underline underline-offset-2">
            coming soon
          </Link>
          , only once a specialist solicitor confirms in writing that it can be done lawfully. Any loan is agreed privately between you and the
          lender, with your own solicitors. We never hold or move money.
        </p>
      </section>
    </PublicPage>
  );
}
