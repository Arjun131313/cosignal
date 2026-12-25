import Link from "next/link";
import { Plus } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/env";
import { formatPounds } from "@/lib/format";
import { CATEGORIES, DEVELOPMENTS, OPERATORS, categoryHref, developmentBySlug, operatorBySlug, placeLabel } from "@/lib/marketplace";
import { FOUNDING_PLACES } from "@/lib/pricing";
import { HOME_QUESTIONS, JOURNEY, PROPOSITION } from "@/lib/proposition";
import { TRY_DEMO } from "@/lib/site-nav";
import { Rows } from "@/components/proposition";
import { MarketSearch } from "@/components/market/market-search";
import { OperatorFlags, RepaidLine } from "@/components/market/operator-facts";
import { PhoneFold } from "@/components/market/phone-fold";
import { OperatorShowcase } from "@/components/market/operator-showcase";
import { Photo, Portrait, RepaymentStrip } from "@/components/market/primitives";
import { TryStep } from "@/components/market/try-step";
import { PublicPage } from "@/components/site-chrome";
import { SetupNotice } from "@/components/setup-notice";
import { RequestInvitationLink } from "@/components/request-invitation-link";
import { EmailListLink } from "@/components/email-list";
import { buttonClass, cx } from "@/components/ui";

const TEXT_LINK = "font-medium text-ink-900 underline decoration-ink-300 underline-offset-4 hover:decoration-ink-900";

const H2 = "font-display text-[1.75rem] leading-[1.1] text-ink-900 sm:text-[2.25rem]";

/** Different records on purpose: some spotless, some late, one with a default. Not a ranking. */
const SHOWCASE = ["harbourline", "fernhollow", "gorsedene", "fenmarsh", "quillfield"];
/** One mostly on time, one with a default, an open dispute and a newcomer. */
const SOME_OPERATORS = ["gorsedene", "ashgrove-vale", "brackenwold", "saltmere"].map((s) => operatorBySlug(s)!);

const PROJECTS = ["sneinton-seven-bed-hmo", ...DEVELOPMENTS.filter((d) => d.operatorSlug === "harbourline").map((d) => d.slug).slice(0, 1), ...DEVELOPMENTS.filter((d) => d.operatorSlug === "larchmere").map((d) => d.slug).slice(0, 1)].map((s) => developmentBySlug(s)!);

export default function Home() {
  return (
    <PublicPage>
      <section className="border-b border-line bg-paper">
        <div className="wrap grid gap-10 pb-6 pt-8 sm:pt-12 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:gap-16 lg:pb-7 lg:pt-10">
          <div>
            <h1 className="font-display text-[2.5rem] leading-[1.05] text-ink-900 sm:text-[3.5rem]">{PROPOSITION.headline}</h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-600">{PROPOSITION.lede}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/marketplace" className={buttonClass("primary", "lg", "max-sm:flex-1 max-sm:px-2 max-sm:text-[0.9375rem]")}>
                Explore operators
              </Link>
              <Link href="/marketplace?tab=developments" className={buttonClass("secondary", "lg", "max-sm:flex-1 max-sm:px-2 max-sm:text-[0.9375rem]")}>
                Explore developments
              </Link>
            </div>
            <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
              <Link href="/for-lenders" className={TEXT_LINK}>
                I am an investor
              </Link>
              <Link href="/for-operators" className={TEXT_LINK}>
                I am a property operator
              </Link>
            </p>
          </div>
          <OperatorShowcase slugs={SHOWCASE} />
        </div>
        <div className="wrap pb-8 lg:pb-12">
          <MarketSearch />
        </div>
      </section>

      {!isSupabaseConfigured() && (
        <div className="wrap pt-8">
          <SetupNotice />
        </div>
      )}

      <section aria-labelledby="h-kinds">
        <div className="wrap py-7 lg:py-16">
          <h2 id="h-kinds" className={H2}>
            What are you looking for?
          </h2>
          <ul className="no-scrollbar -mx-5 mt-5 flex snap-x scroll-px-5 gap-3 overflow-x-auto px-5 sm:-mx-8 sm:scroll-px-8 sm:px-8 lg:mx-0 lg:grid lg:grid-cols-7 lg:px-0">
            {CATEGORIES.map((c) => (
              <li key={c.key} className="group relative w-36 shrink-0 snap-start sm:w-44 lg:w-auto">
                <div className="aspect-square overflow-hidden rounded-xl sm:aspect-[4/5] bg-paper-2">
                  <Photo stem={c.photo} alt="" className="transition-transform duration-500 group-hover:scale-[1.04]" />
                </div>
                <Link href={categoryHref(c)} className="mt-2.5 block font-semibold leading-snug text-ink-900 after:absolute after:inset-0 group-hover:underline">
                  {c.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="h-operators" className="border-y border-line bg-paper">
        <div className="wrap py-7 lg:py-16">
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
            <div>
              <h2 id="h-operators" className={H2}>
                Some of the operators
              </h2>
              <p className="mt-2 max-w-2xl text-lg text-ink-600">Picked for their different records, not because they are the best four.</p>
            </div>
            <Link href="/marketplace" className={buttonClass("secondary")}>
              See all {OPERATORS.length} operators
            </Link>
          </div>
          <ul className="no-scrollbar -mx-5 mt-5 flex snap-x scroll-px-5 gap-4 overflow-x-auto px-5 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-x-6 sm:gap-y-8 sm:px-0 lg:mt-8 lg:grid-cols-4">
            {SOME_OPERATORS.map((o) => (
              <li key={o.slug} className="group relative w-[72%] max-w-72 shrink-0 snap-start sm:w-auto sm:max-w-none">
                <div className="aspect-[5/4] overflow-hidden rounded-2xl bg-paper-2 sm:aspect-square">
                  <Portrait slug={o.slug} name={o.lead.name} className="h-full w-full transition-transform duration-500 group-hover:scale-[1.03]" />
                </div>
                <div className="mt-3 sm:mt-4">
                  <Link href={`/marketplace/operators/${o.slug}`} className="block font-display text-[1.15rem] leading-snug text-ink-900 after:absolute after:inset-0 group-hover:underline">
                    {o.lead.name}
                  </Link>
                  <p className="text-sm text-ink-600">
                    {o.company}, {o.base.town}
                  </p>
                  <RepaidLine o={o} className="mb-1.5 mt-2.5 text-sm" />
                  <RepaymentStrip o={o} />
                  <div className="mt-2.5">
                    <OperatorFlags o={o} />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="h-look">
        <div className="wrap py-7 lg:py-16">
          <h2 id="h-look" className={H2}>
            What they are building
          </h2>
          <ul className="no-scrollbar -mx-5 mt-5 flex snap-x scroll-px-5 gap-4 overflow-x-auto px-5 sm:-mx-8 sm:scroll-px-8 sm:px-8 lg:mx-0 lg:mt-7 lg:grid lg:grid-cols-[1.55fr_1fr] lg:grid-rows-2 lg:gap-5 lg:px-0">
            {PROJECTS.map((d, i) => (
              <li key={d.slug} className={cx("group relative aspect-[4/3] w-[82%] shrink-0 snap-start overflow-hidden rounded-2xl bg-night sm:w-[60%] lg:w-auto", i === 0 ? "lg:row-span-2 lg:aspect-auto" : "lg:aspect-[16/9]")}>
                <Photo stem={d.photos[0]} alt="" size={i === 0 ? "lg" : "sm"} className="transition-transform duration-500 group-hover:scale-[1.02]" />
                <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-night via-night/80 to-transparent p-5 pt-16 text-white">
                  <Link href={`/marketplace/developments/${d.slug}`} className="block font-display text-[1.2rem] leading-snug after:absolute after:inset-0 group-hover:underline">
                    {d.title}
                  </Link>
                  <p className="mt-0.5 text-white/90">
                    {placeLabel(d.place)}. {operatorBySlug(d.operatorSlug)!.company}
                  </p>
                  <p className="num mt-1 text-sm text-white/90">
                    {formatPounds(d.fundingRequired)} over {d.durationMonths} months, self-reported. Capital at risk.
                  </p>
                </div>
              </li>
            ))}
          </ul>
          <Link href="/marketplace?tab=developments" className={buttonClass("secondary", "lg", "mt-6 max-sm:w-full")}>
            Browse all {DEVELOPMENTS.length} developments
          </Link>
        </div>
      </section>

      <section id="how" aria-labelledby="h-how" className="border-y border-line bg-paper">
        <div className="wrap grid gap-x-16 gap-y-8 py-7 lg:grid-cols-[1.1fr_1fr] lg:items-start lg:py-16">
          <div>
            <h2 id="h-how" className={H2}>
              How it works
            </h2>
            <p className="mt-3 max-w-xl text-lg leading-relaxed text-ink-600">
              A loan counts on an operator&rsquo;s record only when the operator and the investor both confirm it.{" "}
              <Link href="/marketplace/operators/fernhollow#track-record" className={TEXT_LINK}>
                See an example track record
              </Link>
            </p>
            <PhoneFold label="Show each step of a loan" className="mt-6">
              <Rows items={JOURNEY} />
            </PhoneFold>
          </div>
          <TryStep />
        </div>
      </section>

      <section id="pilot" aria-labelledby="h-today" className="wrap grid gap-x-16 gap-y-8 py-7 lg:grid-cols-2 lg:py-16">
        <div>
          <h2 id="h-today" className={H2}>
            What you can do today
          </h2>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-ink-600">
            Try everything with example people. With an invitation, you can also record real loans you have already agreed. We do not introduce people to each other yet: that waits for a solicitor&rsquo;s written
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
            <RequestInvitationLink closed={<EmailListLink closed={<p className="text-sm text-ink-700">The email list is not open yet, so we are not collecting addresses.</p>} />} />
          </div>
        </div>
      </section>

      <section aria-labelledby="h-questions" className="border-t border-line">
        <div className="wrap grid gap-x-16 gap-y-6 py-7 lg:grid-cols-[1fr_2.4fr] lg:py-16">
          <h2 id="h-questions" className={H2}>
            Questions
          </h2>
          <div>
            <div className="divide-y divide-line border-y border-line">
              {HOME_QUESTIONS.map((x) => (
                <details key={x.q} className="group">
                  <summary className="flex cursor-pointer list-none items-center gap-4 py-4 font-semibold text-ink-900 [&::-webkit-details-marker]:hidden">
                    <span className="flex-1">{x.q}</span>
                    <Plus size={18} aria-hidden="true" className="shrink-0 text-ink-500 transition-transform duration-200 group-open:rotate-45" />
                  </summary>
                  <p className="max-w-[60ch] pb-5 leading-relaxed text-ink-700">{x.a}</p>
                </details>
              ))}
            </div>
            <p className="mt-4 text-ink-600">
              More on{" "}
              <Link href="/trust#checks" className={TEXT_LINK}>
                what each check does not tell you
              </Link>
              , and the{" "}
              <Link href="/trust#questions" className={TEXT_LINK}>
                other common questions
              </Link>
              .
            </p>
          </div>
        </div>
      </section>
    </PublicPage>
  );
}
