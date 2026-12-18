import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, EyeOff, KeyRound, ScrollText } from "lucide-react";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { JourneySteps, LiveVersusDemo } from "@/components/proposition";
import { buttonClass } from "@/components/ui";
import { PROPOSITION } from "@/lib/proposition";

export const metadata: Metadata = { title: "For capital investors" };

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
    d: "Every confirmation, delay and dispute is kept, with who said it and when. Nobody can edit or delete it, including us.",
  },
  {
    icon: EyeOff,
    t: "Your details stay yours",
    d: "Operators see that your checks passed, never your documents, balances or account details.",
  },
];

export default function ForInvestorsPage() {
  return (
    <PublicPage>
      <PublicHero
        title="Find property operators and check their records."
        aside={
          <div className="flex flex-wrap gap-3 lg:justify-end">
            <Link href="/demo/join" className={buttonClass("secondary")}>
              Try the sign-up checks
            </Link>
            <Link href="/sign-up" className={buttonClass("primary")}>
              Create a free investor account
            </Link>
          </div>
        }
      >
        <p>{PROPOSITION.short} Free for capital investors.</p>
        <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1">
          <Link href="/marketplace" className="font-semibold text-ink-900 underline underline-offset-2">
            Explore the marketplace
          </Link>
          <Link href="/demo/investor" className="font-semibold text-ink-900 underline underline-offset-2">
            See the investor dashboard
          </Link>
        </p>
      </PublicHero>

      <section aria-labelledby="h-how" className="mx-auto max-w-6xl px-6 pb-14">
        <h2 id="h-how" className="mb-5 font-display text-[1.6rem] leading-tight">
          How it works
        </h2>
        <JourneySteps />
      </section>

      <section aria-labelledby="points" className="mx-auto max-w-6xl px-6 pb-14">
        <h2 id="points" className="sr-only">
          What you get
        </h2>
        <ul className="grid gap-x-10 gap-y-8 border-t border-line pt-10 md:grid-cols-2">
          {POINTS.map((b) => (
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

      <section aria-labelledby="h-live" className="mx-auto max-w-6xl px-6 pb-14">
        <h2 id="h-live" className="mb-5 font-display text-[1.6rem] leading-tight">
          What works today
        </h2>
        <LiveVersusDemo />
      </section>

      <section className="border-y border-line bg-white">
        <div className="mx-auto max-w-6xl px-6 py-14">
          <h2 className="font-display text-[1.6rem] leading-tight">What we never do</h2>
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
