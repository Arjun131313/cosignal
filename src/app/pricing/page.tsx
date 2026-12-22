import type { Metadata } from "next";
import Link from "next/link";
import { Check, FlaskConical, Plus } from "lucide-react";
import { FOUNDING_PLACES, PLANS } from "@/lib/pricing";
import { BETA_NOTE } from "@/lib/proposition";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { cx } from "@/components/ui";

export const metadata: Metadata = {
  title: "Pricing",
  description: "What membership costs for operators and investors. No commission and no completion fees.",
};

const FAQ = [
  {
    q: "Do you take a cut of the money raised?",
    a: "No. Operators pay a flat monthly fee and nothing else: no commission, no completion fee and nothing linked to the size of a loan. We never arrange, hold or move money.",
  },
  {
    q: "Why are capital investors free?",
    a: "A track record only means something when both sides confirm it. Charging investors would make them less likely to confirm.",
  },
  {
    q: "Can an operator pay for a better score?",
    a: "No. Checks, reviews and track record figures are the same on every plan. Paying more buys more listings and tools, never a better result.",
  },
  {
    q: "What does \u201ckept at £40\u201d mean?",
    a: `The first ${FOUNDING_PLACES} operators pay £40 a month for as long as they stay continuously subscribed, even after the standard price applies.`,
  },
  {
    q: "Am I charged during the test version?",
    a: "No. Nobody is charged while the site is a test version. We will tell you before any billing starts.",
  },
  {
    q: "Is the marketplace live?",
    a: "Not yet. It runs in demonstration mode with fictional operators and developments. Introductions and investment stay switched off until a specialist solicitor has advised in writing.",
  },
];

const NOW = PLANS.filter((p) => p.available === "now");
const LATER = PLANS.filter((p) => p.available === "later");

export default function PricingPage() {
  return (
    <PublicPage>
      <PublicHero eyebrow="Pricing" title="One flat monthly fee for operators. Free for capital investors.">
        <p>No commission, no completion fees and nothing linked to the size of a loan. Prices are before VAT where it applies.</p>
      </PublicHero>

      <section aria-labelledby="plans" className="wrap">
        <h2 id="plans" className="sr-only">
          Plans
        </h2>
        <div className="grid gap-5 md:max-w-4xl md:grid-cols-2">
          {NOW.map((p) => {
            const founding = p.id === "founding";
            return (
              <article key={p.id} className={cx("relative flex flex-col rounded-[var(--radius-card)] border bg-white p-6", founding ? "border-ink-900 shadow-[var(--shadow-lift)] ring-1 ring-ink-900" : "border-line")}>
                {founding && <p className="absolute -top-3 left-6 rounded-md bg-brick-600 px-2.5 py-1 text-xs font-semibold text-white">First {FOUNDING_PLACES} only</p>}
                <h3 className="text-lg font-semibold text-ink-900">{p.name}</h3>
                <p className="mt-1 text-sm text-ink-700">{p.who}</p>
                <p className="mt-4 font-display text-[2.4rem] leading-none text-ink-900" data-testid={`price-${p.id}`}>
                  {p.monthlyPounds === 0 ? "Free" : `£${p.monthlyPounds}`}
                  {p.monthlyPounds > 0 && <span className="ml-1 text-base font-normal text-ink-500">a month</span>}
                </p>
                <ul className="mt-6 space-y-2 text-sm">
                  {p.features.map((f) => (
                    <li key={f} className="flex gap-2 text-ink-800">
                      <Check size={16} className="mt-0.5 shrink-0 text-ink-900" aria-hidden="true" />
                      {f}
                    </li>
                  ))}
                  {p.coming?.map((f) => (
                    <li key={f} className="flex gap-2 text-ink-600">
                      <FlaskConical size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                      <span>
                        {f} <span className="text-xs">(in the demonstration)</span>
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-auto pt-8">
                  <Link
                    href="/sign-up"
                    className={cx("inline-flex h-10 w-full items-center justify-center whitespace-nowrap rounded-md text-sm font-semibold", founding ? "bg-ink-900 text-white hover:bg-ink-800" : "ring-1 ring-inset ring-ink-200 hover:ring-ink-400")}
                  >
                    Join with an invitation
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
        <p className="mt-4 text-sm text-ink-600">{BETA_NOTE} Lending to property projects puts your capital at risk.</p>

        <div className="mt-10 border-t border-line pt-6 md:max-w-4xl">
          <h3 className="font-semibold text-ink-900">Prices after the {FOUNDING_PLACES} founding places are taken</h3>
          <p className="mt-1 text-sm text-ink-600">Not open yet. Founding members keep £40.</p>
          <div className="mt-4 divide-y divide-line border-y border-line">
            {LATER.map((p) => (
              <details key={p.id} className="group">
                <summary className="flex cursor-pointer list-none items-center gap-4 py-4 [&::-webkit-details-marker]:hidden">
                  <span className="min-w-0 flex-1">
                    <span className="font-semibold text-ink-900">{p.name}</span>
                    <span className="block text-sm text-ink-600">{p.who}</span>
                  </span>
                  <span className="num whitespace-nowrap font-semibold text-ink-900" data-testid={`price-${p.id}`}>
                    £{p.monthlyPounds} <span className="text-sm font-normal text-ink-600">a month</span>
                  </span>
                  <Plus size={18} aria-hidden="true" className="shrink-0 text-ink-500 transition-transform duration-200 group-open:rotate-45" />
                </summary>
                <ul className="space-y-2 pb-5 text-sm text-ink-700">
                  {p.features.map((f) => (
                    <li key={f} className="flex gap-2">
                      <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-ink-400" />
                      {f}
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="faq" className="wrap py-16">
        <h2 id="faq" className="font-display text-[1.6rem] text-ink-900">
          Questions
        </h2>
        <dl className="mt-6 grid gap-x-10 gap-y-6 md:grid-cols-2">
          {FAQ.map((f) => (
            <div key={f.q}>
              <dt className="font-semibold text-ink-900">{f.q}</dt>
              <dd className="mt-1.5 text-ink-700">{f.a}</dd>
            </div>
          ))}
        </dl>
      </section>
    </PublicPage>
  );
}
