import type { Metadata } from "next";
import Link from "next/link";
import { Check, Clock } from "lucide-react";
import { FOUNDING_PLACES, PLANS, priceLabel } from "@/lib/pricing";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { buttonClass, cx } from "@/components/ui";

export const metadata: Metadata = { title: "Pricing" };

const FAQ = [
  {
    q: "Do you take a cut of the loan?",
    a: "No. We charge operators a flat monthly fee and nothing else. We never arrange, hold or move money, so there is nothing to take a cut of.",
  },
  {
    q: "Why are lenders free?",
    a: "A track record only means something when both sides confirm it. Charging lenders would make them less likely to confirm.",
  },
  {
    q: "What does \u201ckept at £40\u201d mean?",
    a: `The first ${FOUNDING_PLACES} operators pay £40 a month for as long as they stay members, even after the standard price rises.`,
  },
  {
    q: "Am I charged during the test version?",
    a: "No. Nobody is charged while the site is in its early test version. We will tell you before any billing starts.",
  },
];

export default function PricingPage() {
  const now = PLANS.filter((p) => p.available === "now");
  const later = PLANS.filter((p) => p.available === "later");
  return (
    <PublicPage>
      <PublicHero title="One flat monthly fee for operators. Free for lenders.">
        <p>No commission, no completion fees and nothing linked to the size of a loan. Prices are before VAT where it applies.</p>
        <p className="text-base">During the test version nobody is charged, and you should use fictional details only.</p>
      </PublicHero>

      <section aria-labelledby="plans-now" className="mx-auto max-w-6xl px-6">
        <h2 id="plans-now" className="sr-only">
          Plans available now
        </h2>
        <div className="grid gap-6 md:grid-cols-2">
          {now.map((p) => {
            const founding = p.id === "founding";
            return (
              <article
                key={p.id}
                className={cx("flex flex-col rounded-[var(--radius-card)] border bg-white p-6 sm:p-8", founding ? "border-ink-900 ring-1 ring-ink-900" : "border-line")}
              >
                <h3 className="text-lg font-semibold text-ink-900">{p.name}</h3>
                <p className="mt-1 text-sm text-ink-700">{p.who}</p>
                <p className="mt-6 font-display text-[2.4rem] leading-none text-ink-900" data-testid={`price-${p.id}`}>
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
                    <li key={f} className="flex gap-2 text-ink-500">
                      <Clock size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                      <span>
                        {f} <span className="text-xs">(coming)</span>
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-auto pt-8">
                  <Link href="/sign-up" className={buttonClass(founding ? "primary" : "secondary", "md", "w-full")}>
                    {founding ? "Join as a founding operator" : "Create a free lender account"}
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="plans-later" className="mx-auto max-w-6xl px-6 pt-14">
        <h2 id="plans-later" className="text-lg font-semibold text-ink-900">
          Planned for later
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-ink-700">
          Once the {FOUNDING_PLACES} founding places are taken, new operators will choose from these. Founding members keep £40.
        </p>
        <div className="mt-5 overflow-x-auto rounded-[var(--radius-card)] border border-line bg-white" role="region" aria-label="Plans planned for later" tabIndex={0}>
          <table className="w-full min-w-[36rem] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs text-ink-500">
                <th scope="col" className="px-5 py-3 font-medium">Plan</th>
                <th scope="col" className="px-5 py-3 font-medium">Price</th>
                <th scope="col" className="px-5 py-3 font-medium">For</th>
                <th scope="col" className="px-5 py-3 font-medium">Adds</th>
              </tr>
            </thead>
            <tbody>
              {later.map((p) => (
                <tr key={p.id} className="border-b border-line/70 last:border-b-0">
                  <th scope="row" className="px-5 py-3 text-left font-semibold text-ink-900">{p.name}</th>
                  <td className="num whitespace-nowrap px-5 py-3">{priceLabel(p)}</td>
                  <td className="px-5 py-3 text-ink-700">{p.who}</td>
                  <td className="px-5 py-3 text-ink-700">{p.features.join(". ")}.</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="faq" className="mx-auto max-w-6xl px-6 py-16">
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
