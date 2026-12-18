import type { Metadata } from "next";
import Link from "next/link";
import { EyeOff, KeyRound, MessageSquareLock, ScrollText } from "lucide-react";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { buttonClass } from "@/components/ui";

export const metadata: Metadata = { title: "For private lenders" };

const POINTS = [
  {
    icon: KeyRound,
    t: "Nothing counts until you confirm it",
    d: "A milestone on a loan you made is complete only when you and the operator both confirm it. If you disagree, it shows as disputed.",
  },
  {
    icon: ScrollText,
    t: "A permanent history",
    d: "Every confirmation, delay and dispute is kept, with who said it and when. Nobody can edit or delete it, including us.",
  },
  {
    icon: EyeOff,
    t: "See the gaps, not just the highlights",
    d: "When an operator shares a track record, you will see which loans their lenders confirmed and which they entered alone.",
  },
  {
    icon: MessageSquareLock,
    t: "Private messages",
    d: "Talk to the operator about a loan in one place. Our staff cannot open your messages in the app.",
  },
];

export default function ForLendersPage() {
  return (
    <PublicPage>
      <PublicHero
        title="Keep a clear record of the loans you have made."
        aside={
          <div className="flex flex-wrap gap-3 lg:justify-end">
            <Link href="/demo" className={buttonClass("secondary")}>
              Try the demo
            </Link>
            <Link href="/sign-up" className={buttonClass("primary")}>
              Create a free lender account
            </Link>
          </div>
        }
      >
        <p>
          If you lend privately to property operators, you can record each loan with the operator, confirm each step as it happens and keep the full
          history in one place. It is free for lenders.
        </p>
      </PublicHero>

      <section aria-labelledby="points" className="mx-auto max-w-6xl px-6 pb-16">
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

      <section className="border-y border-line bg-white">
        <div className="mx-auto max-w-6xl px-6 py-14">
          <h2 className="font-display text-[1.6rem] leading-tight">What we do not do</h2>
          <ul className="mt-5 grid gap-3 text-ink-700 md:grid-cols-2">
            <li>
              Today we do not list lending opportunities or introduce you to operators. Finding operators is{" "}
              <Link href="/discover" className="font-semibold text-ink-900 underline underline-offset-2">
                coming soon
              </Link>
              , only if a specialist solicitor confirms in writing that it can be done lawfully.
            </li>
            <li>We never hold or move money, and we do not collect repayments.</li>
            <li>We do not set interest rates, check credit or say whether a loan is suitable.</li>
            <li>A good track record does not mean future loans will be repaid. You can lose some or all of the money you lend.</li>
          </ul>
          <p className="mt-6 text-sm text-ink-500">Get independent legal and financial advice before lending.</p>
        </div>
      </section>
    </PublicPage>
  );
}
