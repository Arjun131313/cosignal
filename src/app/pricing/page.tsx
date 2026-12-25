import type { Metadata } from "next";
import Link from "next/link";
import { Check, Clock, FlaskConical, Plus } from "lucide-react";
import { FOUNDING_PLACES, PLANS, TRIAL_DAYS, trialLabel, type Plan } from "@/lib/pricing";
import { BETA_NOTE } from "@/lib/proposition";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { cx } from "@/components/ui";

export const metadata: Metadata = {
  title: "Pricing",
  description: "What membership costs for operators and investors. The fee does not change with the size of a loan.",
};

const FAQ = [
  {
    q: "Do you take a cut of the money raised?",
    a: "No. The monthly fee is all an operator pays us, however large the loan is. We never arrange, hold or move money.",
  },
  {
    q: "Why are capital investors free?",
    a: "A track record only means something when both sides confirm it. Charging investors would make them less likely to confirm.",
  },
  {
    q: "Can an operator pay for a better score?",
    a: "No. Checks, reviews and track record figures are the same on every plan. The larger plans will allow more listings and tools, never a better result.",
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
    q: "Can I cancel?",
    a: "Yes, at any time. Nobody is charged yet, because billing is not built. The full terms will be here before anybody pays.",
  },
  {
    q: "How does the free trial work?",
    a: `Operators will get ${TRIAL_DAYS} days free before the monthly fee starts. Cancel within that time and you pay nothing. Each operator gets one. Trials start when billing opens, not during the test version.`,
  },
  {
    q: "What happens to my records if I leave?",
    a: "You can download a copy first. A loan record belongs to both sides, so it stays for the other one, including anything late or disputed.",
  },
  {
    q: "Is the marketplace live?",
    a: "Not yet. It runs in demonstration mode with fictional operators and developments. Introductions and investment stay switched off until a specialist solicitor has advised in writing.",
  },
];

/** What each side should know beside the price. The rules themselves are in the database (memberships). */
const TERMS: [string, string, string][] = [
  ["Price", "Free", `£40 a month before any VAT for the first ${FOUNDING_PLACES} operators. £59, £99 or £149 after that.`],
  ["Who can join", "People and companies who lend privately to property operators", "People and companies running their own property projects"],
  ["What we check first", "Email, phone, identity, where you live, proof of funds, whether you can lend this way, and that you understand the risks", "Email, phone, identity, your business, that you can act for it, and your experience"],
  ["When you pay", "Never", `After your checks, and after ${TRIAL_DAYS} days free. Nobody is charged during the test version.`],
  ["Changing plan", "Nothing to change", "From your next payment. If you leave the founding price, you cannot come back to it."],
  ["Cancelling", "Close your account at any time", "At any time. You keep your membership until the end of the time you have paid for."],
  ["When your membership ends", "If you close your account, loans you share stay on record for the other side", "New investors stop being able to find you. Your loan records, track record, messages and downloads stay open."],
  ["What paying cannot do", "There is nothing to pay, so nothing to buy", "It cannot buy an approval, pass a check, or change a review or a track record"],
];

/** Sentences read from the left on a phone, under their label. */
const LONG = "max-md:!block max-md:!py-1 max-md:!text-left max-md:before:block";

const NOW = PLANS.filter((p) => p.available === "now");
const LATER = PLANS.filter((p) => p.available === "later");

/** Three lists, never mixed: what works, what is only demonstrated, what does not exist yet. */
function Included({ plan, className }: { plan: Plan; className?: string }) {
  const groups = [
    { title: "Works today", items: plan.features, Icon: Check, cls: "text-ink-900" },
    { title: "Built, not switched on yet", items: plan.coming ?? [], Icon: FlaskConical, cls: "text-ink-600" },
    { title: "Planned, not built", items: plan.planned ?? [], Icon: Clock, cls: "text-ink-600" },
  ].filter((g) => g.items.length);
  return (
    <div className={cx("space-y-4 text-sm", className)}>
      {groups.map((g) => (
        <div key={g.title}>
          <p className="font-semibold text-ink-900">{g.title}</p>
          <ul className="mt-1.5 space-y-1.5">
            {g.items.map((f) => (
              <li key={f} className={cx("flex gap-2", g.cls)}>
                <g.Icon size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                {f}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export default function PricingPage() {
  return (
    <PublicPage>
      <PublicHero eyebrow="Pricing" title="One flat monthly fee for operators. Free for capital investors.">
        <p>The fee is the same whether an operator borrows £20,000 or £2 million. Prices are before VAT where it applies.</p>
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
                {founding && <p className="absolute -top-3 left-6 rounded-md bg-teal-600 px-2.5 py-1 text-xs font-semibold text-white">First {FOUNDING_PLACES} only</p>}
                <h3 className="text-lg font-semibold text-ink-900">{p.name}</h3>
                <p className="mt-1 text-sm text-ink-700">{p.who}</p>
                <p className="mt-4 font-display text-[2.4rem] leading-none text-ink-900" data-testid={`price-${p.id}`}>
                  {p.monthlyPounds === 0 ? "Free" : `£${p.monthlyPounds}`}
                  {p.monthlyPounds > 0 && <span className="ml-1 text-base font-normal text-ink-500">a month</span>}
                </p>
                {trialLabel(p) && (
                  <p className="mt-3 text-sm text-ink-700" data-testid={`trial-${p.id}`}>
                    <span className="font-semibold text-ink-900">{trialLabel(p)}.</span> Cancel at any time. Trials start when billing opens.
                  </p>
                )}
                <Included plan={p} className="mt-6" />
                <div className="mt-auto pt-8">
                  <Link
                    href="/sign-up"
                    className={cx("inline-flex h-10 w-full items-center justify-center whitespace-nowrap rounded-md text-sm font-semibold", founding ? "bg-teal-600 text-white hover:bg-teal-700" : "ring-1 ring-inset ring-ink-200 hover:ring-ink-400")}
                  >
                    Join with an invitation
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
        <p className="mt-4 text-sm text-ink-600">{BETA_NOTE} Finding people and introductions wait for written legal advice. Emails wait until our email service is switched on. Lending to property projects puts your capital at risk.</p>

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
                <Included plan={p} className="pb-5" />
              </details>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="terms" className="wrap pt-16">
        <h2 id="terms" className="font-display text-[1.6rem] text-ink-900">
          Side by side
        </h2>
        <table className="stack mt-6 w-full max-w-4xl text-sm">
          <thead>
            <tr className="text-left">
              <th scope="col">
                <span className="sr-only">About</span>
              </th>
              <th scope="col">Capital investors</th>
              <th scope="col">Operators</th>
            </tr>
          </thead>
          <tbody>
            {TERMS.map(([what, investor, operator]) => (
              <tr key={what} className="border-t border-line align-top">
                <th scope="row" className="py-3 pr-6 text-left font-semibold text-ink-900">
                  {what}
                </th>
                <td data-label="Capital investors" className={cx("py-3 pr-6", LONG)}>
                  {investor}
                </td>
                <td data-label="Operators" className={cx("py-3", LONG)}>
                  {operator}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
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
