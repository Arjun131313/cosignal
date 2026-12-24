import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/env";
import { formatPounds } from "@/lib/format";
import { DEVELOPMENTS, developmentBySlug, operatorBySlug, placeLabel } from "@/lib/marketplace";
import { FOUNDING_PLACES } from "@/lib/pricing";
import { JOURNEY, PROPOSITION } from "@/lib/proposition";
import { TRY_DEMO } from "@/lib/site-nav";
import { Rows } from "@/components/proposition";
import { Photo } from "@/components/market/primitives";
import { TryStep } from "@/components/market/try-step";
import { PublicPage } from "@/components/site-chrome";
import { SetupNotice } from "@/components/setup-notice";
import { RequestInvitationLink } from "@/components/request-invitation-link";
import { buttonClass } from "@/components/ui";
import { DiscoveryWaitlistForm } from "./discover/forms";

const SIDES = [
  { href: "/for-lenders", title: "I lend money", text: "I want to check who I am lending to." },
  { href: "/for-operators", title: "I run property projects", text: "I want to show lenders my record." },
];

const TEXT_LINK = "font-medium text-ink-900 underline decoration-ink-300 underline-offset-4 hover:decoration-ink-900";

const H2 = "font-display text-[1.9rem] leading-[1.08] text-ink-900 sm:text-[2.4rem]";

const EXAMPLE = developmentBySlug("sneinton-seven-bed-hmo")!;
const COSTS = [
  ["Buying the house", EXAMPLE.purchasePrice],
  ["Building work", EXAMPLE.refurbBudget],
  ["Fees, finance and contingency", EXAMPLE.otherCosts],
  ["Paid by the operator", -EXAMPLE.operatorContribution],
] as const;

export default function Home() {
  const operator = operatorBySlug(EXAMPLE.operatorSlug)!;
  const update = EXAMPLE.updates[0];
  return (
    <PublicPage>
      <section className="wrap grid gap-10 pb-12 pt-9 sm:pt-14 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:gap-16 lg:pb-24 lg:pt-20">
        <div>
          <h1 className="font-display text-[2.4rem] leading-[1.03] text-ink-900 sm:text-[3.4rem]">{PROPOSITION.headline}</h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-600">{PROPOSITION.lede}</p>
          <h2 className="mt-8 font-semibold text-ink-900">Which are you?</h2>
          <ul className="mt-3 grid max-w-xl gap-3 sm:grid-cols-2">
            {SIDES.map((s) => (
              <li key={s.href} className="group relative rounded-xl bg-white p-4 ring-1 ring-inset ring-ink-300 transition hover:ring-2 hover:ring-ink-900">
                <Link href={s.href} className="flex items-center justify-between gap-3 text-lg font-semibold text-ink-900 after:absolute after:inset-0">
                  {s.title}
                  <ArrowRight size={18} aria-hidden="true" className="shrink-0 transition-transform group-hover:translate-x-0.5" />
                </Link>
                <p className="mt-0.5 text-ink-600">{s.text}</p>
              </li>
            ))}
          </ul>
        </div>
        <TryStep />
      </section>

      {!isSupabaseConfigured() && (
        <div className="wrap pb-8">
          <SetupNotice />
        </div>
      )}

      <section id="how" aria-labelledby="h-how" className="border-t border-line">
        <div className="wrap grid gap-x-16 gap-y-6 py-10 lg:grid-cols-[1fr_2.4fr] lg:py-20">
          <h2 id="h-how" className={H2}>
            How it works
          </h2>
          <Rows items={JOURNEY} />
        </div>
      </section>

      <section aria-labelledby="h-look" className="bg-paper">
        <div className="wrap py-10 lg:py-20">
          <h2 id="h-look" className={H2}>
            A project, costs and all
          </h2>
          <p className="mt-2 max-w-2xl text-lg text-ink-600">
            {EXAMPLE.title} in {placeLabel(EXAMPLE.place)}, by {operator.company}. It is made up, like everything in the marketplace.
          </p>
          <div className="mt-6 grid gap-6 lg:mt-8 lg:grid-cols-[1.35fr_1fr] lg:gap-14">
            <div>
              <div className="aspect-[3/2] overflow-hidden max-sm:aspect-[16/9] rounded-[var(--radius-card)] bg-paper-2">
                <Photo stem={EXAMPLE.photos[0]} alt="" size="lg" />
              </div>
              <p className="mt-4 max-w-[38rem] leading-relaxed text-ink-700">
                <span className="font-semibold text-ink-900">{update.month}:</span> {update.text}
              </p>
            </div>
            <div>
              <table className="w-full text-left">
                <caption className="sr-only">What the project costs and who pays</caption>
                <tbody className="divide-y divide-line border-y border-line">
                  {COSTS.map(([label, amount]) => (
                    <tr key={label}>
                      <th scope="row" className="py-3 pr-4 font-normal text-ink-700">
                        {label}
                      </th>
                      <td className="num py-3 text-right text-ink-900">{amount < 0 ? `\u2212${formatPounds(-amount)}` : formatPounds(amount)}</td>
                    </tr>
                  ))}
                  <tr className="font-semibold text-ink-900">
                    <th scope="row" className="py-3 pr-4">
                      Needed from private investors
                    </th>
                    <td className="num py-3 text-right">{formatPounds(EXAMPLE.fundingRequired)}</td>
                  </tr>
                </tbody>
              </table>
              <p className="mt-3 text-sm text-ink-600">Figures self-reported by the operator. Capital at risk.</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link href={`/marketplace/developments/${EXAMPLE.slug}`} className={buttonClass("secondary", "lg")}>
                  See the whole project
                </Link>
                <Link href="/marketplace" className="inline-flex h-12 items-center px-2 font-semibold text-ink-900 underline decoration-ink-300 underline-offset-4 hover:decoration-ink-900">
                  Browse all {DEVELOPMENTS.length}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="pilot" aria-labelledby="h-today" className="wrap grid gap-x-16 gap-y-8 py-10 lg:grid-cols-2 lg:py-20">
        <div>
          <h2 id="h-today" className={H2}>
            What you can do today
          </h2>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-ink-600">
            Try everything with made-up people. With an invitation, you can also record real loans you have already agreed. We do not introduce people to each other yet: that waits for a solicitor&rsquo;s written
            advice.
          </p>
          <Link href={TRY_DEMO.href} className={buttonClass("primary", "lg", "mt-6")}>
            {TRY_DEMO.label}
          </Link>
        </div>
        <div className="border-line max-lg:border-t max-lg:pt-8 lg:border-l lg:pl-16">
          <p className="text-lg font-semibold text-ink-900">Free for investors. £40 a month before any VAT for the first {FOUNDING_PLACES} operators.</p>
          <p className="mt-1.5 text-ink-600">
            The fee stays the same however much an operator borrows, and nobody is charged during the test version.{" "}
            <Link href="/pricing" className={TEXT_LINK}>
              See pricing
            </Link>
          </p>
          <div className="mt-6">
            <RequestInvitationLink closed={<DiscoveryWaitlistForm />} />
          </div>
        </div>
      </section>

      <p className="wrap border-t border-line py-6 text-ink-600">
        Questions? Read{" "}
        <Link href="/trust#checks" className={TEXT_LINK}>
          what we check, and what each check doesn&rsquo;t tell you
        </Link>
        , or the{" "}
        <Link href="/trust#questions" className={TEXT_LINK}>
          common questions
        </Link>
        .
      </p>
    </PublicPage>
  );
}
