import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, EyeOff, Plus, ShieldCheck } from "lucide-react";
import { Suspense } from "react";
import { BENEFITS, INVESTOR_CHECKS } from "@/lib/benefits";
import { BRAND } from "@/lib/brand";
import type { ListSide } from "@/lib/email-list";
import { openList } from "@/lib/email-list-open";
import { EXAMPLE_LOANS, EXAMPLE_OPERATOR, OUTCOME_LABELS } from "@/lib/demo-data";
import { formatDate, formatPounds } from "@/lib/format";
import { FOUNDING_PLACES } from "@/lib/pricing";
import { BenefitList } from "@/components/benefits";
import { Join, JoinLoading } from "@/components/email-list";
import { Photo } from "@/components/market/primitives";
import { AdvertPage } from "@/components/site-chrome";
import { buttonClass, cx } from "@/components/ui";

const title = "Property expertise meets private capital";
const description = "A UK website for private investors and property operators, with checks on both sides and track records you can examine. Planned launch: early 2027. Capital lent is at risk.";

export const metadata: Metadata = { title, description, openGraph: { title: `${BRAND}. ${title}`, description } };

type Search = PageProps<"/launch">["searchParams"];

/** Which side the visitor said they are on, from the button or the advert. Anything else asks them. */
async function sideFrom(searchParams: Search): Promise<ListSide | undefined> {
  const { as } = await searchParams;
  return as === "investor" ? "lender" : as === "operator" ? "operator" : undefined;
}

const JOIN = {
  lender: { href: "/launch?as=investor#join", label: "Join as an investor", other: "I am a property operator" },
  operator: { href: "/launch?as=operator#join", label: "Join as a property operator", other: "I am an investor" },
} as const;

const H2 = "font-display text-[2rem] leading-[1.08] text-ink-900 sm:text-[2.6rem]";
const LINK = "font-semibold text-ink-900 underline decoration-ink-300 underline-offset-4 hover:decoration-ink-900";

function JoinButtons({ className }: { className?: string }) {
  return (
    <div className={cx("flex flex-col gap-3 sm:flex-row sm:flex-wrap", className)}>
      <Link href={JOIN.lender.href} className={buttonClass("primary", "lg")}>
        {JOIN.lender.label}
      </Link>
      <Link href={JOIN.operator.href} className={buttonClass("secondary", "lg")}>
        {JOIN.operator.label}
      </Link>
    </div>
  );
}

/** The email box itself, with the investor or operator choice inside it. While the list is closed: two buttons, and an honest answer when one is pressed. */
async function JoinHere({ searchParams }: { searchParams: Search }) {
  const [side, open] = await Promise.all([sideFrom(searchParams), openList()]);
  if (open) {
    return (
      <div className="max-w-[31rem]">
        <Join key={side} side={side} choose risk={false} />
        <p className="mt-4 text-sm text-ink-700">Free for investors. We never hold or move money.</p>
      </div>
    );
  }
  if (!side) {
    return (
      <>
        <JoinButtons />
        <p className="mt-4 text-ink-700">Join the list and we will email you when we open. It is free for investors, and we never hold or move money.</p>
      </>
    );
  }
  return (
    <div className="max-w-[31rem]">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 className="font-display text-xl text-ink-900">{JOIN[side].label}</h2>
        <Link href={JOIN[side === "lender" ? "operator" : "lender"].href} className={cx(LINK, "text-sm")}>
          {JOIN[side].other}
        </Link>
      </div>
      <Join side={side} risk={false} />
      <p className="mt-4 text-sm text-ink-700">We never hold or move money.</p>
    </div>
  );
}

/** The same form again for somebody who has read to the end. */
async function JoinAgain({ searchParams }: { searchParams: Search }) {
  const [side, open] = await Promise.all([sideFrom(searchParams), openList()]);
  return open ? <Join key={side} side={side} choose risk={false} /> : <JoinButtons />;
}

const PANELS = [
  { side: "lender", id: "for-investors", tab: "For investors", photo: "terrace-walk", at: "object-[60%_70%]" },
  { side: "operator", id: "for-operators", tab: "For operators", photo: "reno-extension", at: "object-center" },
] as const;

/** Both sides are on the page. Two radio buttons choose which one shows, so it works before any script has loaded. */
function Benefits({ side = "lender" }: { side?: ListSide }) {
  return (
    <div className="group/aud">
      <fieldset className="mx-auto flex w-full max-w-md rounded-xl bg-ink-100 p-1">
        <legend className="sr-only">Show the benefits</legend>
        {PANELS.map((p) => (
          <label key={p.side} className="flex h-12 flex-1 cursor-pointer items-center justify-center rounded-lg px-3 font-semibold text-ink-600 transition-colors hover:text-ink-900 has-checked:bg-white has-checked:text-ink-900 has-checked:shadow-[var(--shadow-window)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-teal-600">
            <input type="radio" name="audience" value={p.side} defaultChecked={p.side === side} className="sr-only" />
            {p.tab}
          </label>
        ))}
      </fieldset>
      {PANELS.map((p) => {
        const b = BENEFITS[p.side];
        return (
          <div key={p.side} id={p.id} className={cx("mt-10 lg:mt-14", p.side === "lender" ? "group-has-[input[value=operator]:checked]/aud:hidden" : "group-has-[input[value=lender]:checked]/aud:hidden")}>
            <div className="grid gap-x-14 gap-y-8 lg:grid-cols-[1.9fr_1fr]">
              <div>
                <h2 className={cx(H2, "max-w-[22ch]")}>{b.title}</h2>
                <p className="mt-4 text-lg text-ink-600">This is what we are building for launch. Introductions stay off until we have written specialist regulatory advice.</p>
                <BenefitList items={b.top} className="mt-8 grid gap-x-12 gap-y-8 sm:grid-cols-2 lg:mt-10 lg:gap-y-10" />
              </div>
              <div className="aspect-[3/2] overflow-hidden rounded-2xl bg-paper-2 lg:aspect-auto">
                <Photo stem={p.photo} alt="" size="lg" sizes="(min-width: 1024px) 26rem, 100vw" className={p.at} />
              </div>
            </div>
            <details className="group/more mt-9 border-y border-line">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-lg font-semibold text-ink-900 [&::-webkit-details-marker]:hidden">
                {b.more.length} more reasons to join
                <Plus size={20} aria-hidden="true" className="shrink-0 text-ink-500 transition-transform duration-200 group-open/more:rotate-45" />
              </summary>
              <BenefitList items={b.more} className="grid gap-x-12 gap-y-8 pb-9 pt-3 sm:grid-cols-2 lg:grid-cols-3" />
            </details>
            <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-4">
              <Link href={JOIN[p.side].href} className={buttonClass("primary", "lg", "max-sm:w-full")}>
                {JOIN[p.side].label}
              </Link>
              <p className="max-w-[38rem] text-sm text-ink-700">
                {p.side === "lender" ? "Capital at risk. You can lose some or all of the money you lend, and no check or track record changes that." : `Planned price: £40 a month before any VAT for the first ${FOUNDING_PLACES} operators. Investors' capital is at risk.`}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

async function BenefitsFor({ searchParams }: { searchParams: Search }) {
  const side = await sideFrom(searchParams);
  return <Benefits key={side} side={side} />;
}

/** What an operator is told about an investor, and what they are never shown. A made-up person. */
const SEEN = [
  ["Approved member", "Yes"],
  ["Looks for", "Refurbishment"],
  ["Areas", "East Midlands"],
  ["Loan length", "6 to 12 months"],
] as const;
const HIDDEN = ["Bank statements", "Documents", "Account details", "Balances"] as const;

function InvestorChecks() {
  return (
    <div className="mt-10 grid gap-x-14 gap-y-10 lg:mt-14 lg:grid-cols-[1.6fr_1fr] lg:items-start">
      <dl className="divide-y divide-line border-y border-line">
        {INVESTOR_CHECKS.map((g) => (
          <div key={g.t} className="grid gap-x-8 gap-y-2.5 py-5 sm:grid-cols-[13rem_1fr]">
            <dt className="font-display text-lg text-ink-900">{g.t}</dt>
            <dd>
              <ul className="grid grid-cols-2 gap-x-5 gap-y-2 sm:gap-x-8">
                {g.items.map((i) => (
                  <li key={i} className="flex gap-2.5 text-ink-700">
                    <Check size={18} strokeWidth={2.25} aria-hidden="true" className="mt-1 shrink-0 text-teal-600" />
                    {i}
                  </li>
                ))}
              </ul>
            </dd>
          </div>
        ))}
      </dl>
      <figure>
        <div className="rounded-[var(--radius-card)] bg-white p-6 shadow-[var(--shadow-window)]">
          <h3 className="flex items-center gap-2.5 font-display text-lg text-ink-900">
            <ShieldCheck size={22} strokeWidth={1.75} aria-hidden="true" className="text-ink-700" />
            What an operator sees
          </h3>
          <dl className="mt-4 grid gap-2.5">
            {SEEN.map(([t, d]) => (
              <div key={t} className="flex justify-between gap-6">
                <dt className="text-ink-600">{t}</dt>
                <dd className="text-right font-semibold text-ink-900">{d}</dd>
              </div>
            ))}
          </dl>
          <h3 className="mt-6 flex items-center gap-2.5 border-t border-line pt-5 font-display text-lg text-ink-900">
            <EyeOff size={22} strokeWidth={1.75} aria-hidden="true" className="text-ink-700" />
            What they never see
          </h3>
          <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-ink-600">
            {HIDDEN.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
        </div>
        <figcaption className="mt-3 text-sm text-ink-600">A made-up investor who chose to show this. Their name appears only once an introduction is accepted.</figcaption>
      </figure>
    </div>
  );
}

/** A made-up loan that both sides confirmed, told in the order it happened. */
const loan = (ref: string) => EXAMPLE_LOANS.find((l) => l.ref === ref)!;
const LOAN = loan("L12");
const STEPS = [
  { t: "Loan agreed", d: formatPounds(LOAN.amountPounds) },
  { t: "Money sent", d: formatDate(LOAN.started) },
  { t: "Due back", d: formatDate(LOAN.due) },
  { t: "Paid back in full", d: "On time" },
];

/** The three labels, each on a loan from the same made-up record. Colours mean the same everywhere on the site. */
const LABELS = [
  { t: "Independently verified", dot: "bg-sky-600", bar: "border-sky-600", loan: loan("L08"), d: "Both sides confirmed it and we looked at a document too. We do not check loan documents yet." },
  { t: "Confirmed by both", dot: "bg-signal-600", bar: "border-signal-600", loan: loan("L11"), d: "The operator and the lender each said the same thing from their own account. Nobody else checked it." },
  { t: "Self-reported", dot: "bg-ink-400", bar: "border-ink-400", loan: loan("L09"), d: "The operator typed it in and nobody else has confirmed it. Ask for proof." },
] as const;

const DIFFERENT = [
  { t: "Checks on both sides", d: "Investors and operators will each be checked before they can find one another." },
  { t: "Problems stay visible", d: "An operator cannot hide a late repayment, default or dispute recorded here." },
  { t: "Reviews come from confirmed loans", d: "Nobody can leave one until both sides have confirmed the repayment. Ask about the loans that went wrong too." },
  { t: "Nobody can buy a better record", d: "Paying us changes nothing about a check, a record or a review." },
  { t: "Your finances stay private", d: "Operators never see an investor's documents, balances or account details." },
  { t: "We never hold or move money", d: "It goes straight from investor to operator, under a contract they agree between themselves." },
] as const;

const QUESTIONS = [
  { q: "What can I do today?", a: `Join the email list, read the guides and try the site with made-up people and projects. We plan to open ${BRAND} in early 2027. Finding and contacting real people stays switched off until we have specialist regulatory advice in writing, so that part may open later.` },
  { q: "Does passing the checks mean somebody is safe to lend to?", a: "No. A check shows who somebody is and what we looked at on the day. It is not a credit check or a guarantee, and it cannot tell you whether a loan will be repaid." },
  { q: "What will you check about operators?", a: "Their identity, email address and phone number, the public record of their company, their authority to act for it, and public records for some of their past projects. We do not check credit or criminal records." },
  { q: "Could I lose money?", a: "Yes. You can lose some or all of the money you lend. These loans are not covered by the Financial Services Compensation Scheme, and it can be hard to get your money back early. Get independent legal and financial advice first." },
  { q: "What will it cost?", a: `Nothing for investors. Operators will pay one monthly fee, planned at £40 before any VAT for the first ${FOUNDING_PLACES}, and £59, £99 or £149 for plans after that. There is no commission, introduction fee or success fee.` },
] as const;

function Side({ door, who, does }: { door: string; who: string; does: string }) {
  return (
    <div className="min-w-0">
      <div className="aspect-[4/5] overflow-hidden rounded-2xl bg-paper-2">
        <Photo stem={door} alt="" />
      </div>
      <p className="mt-3 font-display text-lg leading-tight text-ink-900">{who}</p>
      <p className="text-sm text-ink-600">{does}</p>
    </div>
  );
}

const Tick = () => (
  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-signal-600 text-white sm:size-9">
    <Check size={18} strokeWidth={2.75} />
  </span>
);

/** One loan between the two people in it: a tick from each side on every line. */
function SharedRecord() {
  return (
    <figure className="mt-10 lg:mt-12">
      <div className="grid grid-cols-2 gap-x-4 gap-y-6 lg:grid-cols-[15rem_1fr_15rem] lg:gap-x-10">
        <Side door="door-blue" who="The operator" does="Borrowed the money" />
        <div className="order-last col-span-2 lg:order-none lg:col-span-1 lg:self-center">
          <p className="text-center text-sm text-ink-600">Example loan</p>
          <h3 className="mt-0.5 text-center font-display text-xl text-ink-900 sm:text-2xl">{LOAN.project}</h3>
          <ul className="mt-5 grid gap-2.5">
            {STEPS.map((s) => (
              <li key={s.t} className="flex items-center gap-3 rounded-full bg-white p-2 shadow-[var(--shadow-window)] sm:p-2.5">
                <span aria-hidden="true">
                  <Tick />
                </span>
                <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-center gap-x-2.5 text-center">
                  <span className="text-ink-600">{s.t}</span>
                  <span className="num font-semibold text-ink-900">{s.d}</span>
                </span>
                <span aria-hidden="true">
                  <Tick />
                </span>
                <span className="sr-only">Confirmed by both</span>
              </li>
            ))}
          </ul>
          <p className="mx-auto mt-5 max-w-[34rem] text-center text-ink-700">Each tick is one person confirming that step. We have not checked it ourselves. This loan was repaid on time. Not every loan is, and investors can lose money.</p>
        </div>
        <Side door="door-yellow" who="The investor" does="Lent the money" />
      </div>
      <figcaption className="mt-6 text-sm text-ink-600">
        A made-up loan to {EXAMPLE_OPERATOR.name}, a fictional company.
      </figcaption>
    </figure>
  );
}

export default function LaunchPage({ searchParams }: PageProps<"/launch">) {
  return (
    <AdvertPage note="Launching early 2027">
      <section className="relative">
        <div className="h-32 bg-paper-2 sm:h-64 lg:absolute lg:inset-y-0 lg:right-0 lg:h-auto lg:w-1/2">
          <Photo stem="grey-house" alt="" size="lg" priority sizes="(min-width: 1024px) 50vw, 100vw" className="object-[72%_88%]" />
        </div>
        <div className="wrap">
          <div className="pb-11 pt-7 lg:flex lg:min-h-[36rem] lg:w-1/2 lg:flex-col lg:justify-center lg:py-14 lg:pr-16">
            <h1 className="font-display text-[2.5rem] leading-[1.02] text-ink-900 sm:text-[3.75rem] lg:text-[4rem]">Property expertise meets private capital.</h1>
            <p className="mt-5 max-w-[33rem] text-lg leading-relaxed text-ink-600 lg:text-xl lg:leading-relaxed">
              {BRAND} will connect vetted investors with credible property operators through transparent track records, evidence-backed profiles and meaningful introductions.
            </p>
            <div id="join" className="mt-7 scroll-mt-6">
              <Suspense fallback={<JoinLoading />}>
                <JoinHere searchParams={searchParams} />
              </Suspense>
            </div>
          </div>
        </div>
      </section>

      <section aria-label="Benefits for each side" className="border-t border-line py-12 lg:py-20">
        <div className="wrap">
          <Suspense fallback={<Benefits />}>
            <BenefitsFor searchParams={searchParams} />
          </Suspense>
        </div>
      </section>

      <section aria-labelledby="h-checked" className="bg-paper py-14 lg:py-24">
        <div className="wrap">
          <h2 id="h-checked" className={cx(H2, "max-w-[24ch]")}>
            Every investor will have to pass our checks before they can find a new operator
          </h2>
          <p className="mt-4 max-w-[44rem] text-lg leading-relaxed text-ink-600">
            Proof of funds will be compulsory, so any new investor who approaches an operator will already have shown it to us. Until we approve them they see guides and made-up examples, never the name, projects or contact details of an operator they do not already deal with. The checks are built and will open before launch.
          </p>
          <InvestorChecks />
        </div>
      </section>

      <section aria-labelledby="h-different" className="py-14 lg:py-24">
        <div className="wrap">
          <h2 id="h-different" className={cx(H2, "max-w-[24ch]")}>
            What makes {BRAND} different
          </h2>
          <p className="mt-4 max-w-[44rem] text-lg leading-relaxed text-ink-600">Anybody can say they repay their loans. Here, we ask the person who lent the money.</p>
          <SharedRecord />
          <h3 className="mt-14 font-display text-2xl text-ink-900 lg:mt-20">Every figure shows who has confirmed it</h3>
          <ul className="mt-6 grid gap-x-10 gap-y-9 md:grid-cols-3">
            {LABELS.map((l) => (
              <li key={l.t} className={cx("border-t-[3px] pt-4", l.bar)}>
                <p className="flex items-center gap-2.5 text-lg font-semibold text-ink-900">
                  <span aria-hidden="true" className={cx("size-2.5 rounded-full", l.dot)} />
                  {l.t}
                </p>
                <p className="mt-2 leading-relaxed text-ink-600">{l.d}</p>
                <p className="mt-3 text-sm text-ink-600">
                  Example: {l.loan.project}, {formatPounds(l.loan.amountPounds)}. {OUTCOME_LABELS[l.loan.outcome]}.
                </p>
              </li>
            ))}
          </ul>
          <dl className="mt-14 grid gap-x-12 gap-y-7 border-t border-line pt-10 sm:grid-cols-2 lg:mt-16 lg:grid-cols-3">
            {DIFFERENT.map((x) => (
              <div key={x.t}>
                <dt className="text-lg font-semibold text-ink-900">{x.t}</dt>
                <dd className="mt-1 leading-relaxed text-ink-600">{x.d}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section aria-labelledby="h-questions" className="border-t border-line bg-paper py-12 lg:py-20">
        <div className="wrap grid gap-x-16 gap-y-6 lg:grid-cols-[1fr_2.2fr]">
          <h2 id="h-questions" className={H2}>
            Before you join
          </h2>
          <div className="divide-y divide-line border-y border-line">
            {QUESTIONS.map((x) => (
              <details key={x.q} className="group">
                <summary className="flex cursor-pointer list-none items-center gap-4 py-4 text-lg font-semibold text-ink-900 [&::-webkit-details-marker]:hidden">
                  <span className="flex-1">{x.q}</span>
                  <Plus size={20} aria-hidden="true" className="shrink-0 text-ink-500 transition-transform duration-200 group-open:rotate-45" />
                </summary>
                <p className="max-w-[62ch] pb-5 leading-relaxed text-ink-700">{x.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="h-join" className="py-14 lg:py-20">
        <div className="wrap grid gap-x-14 gap-y-7 lg:grid-cols-[1.2fr_1fr] lg:items-start">
          <div>
            <h2 id="h-join" className={H2}>
              Be there when we open
            </h2>
            <div className="mt-6 max-w-[31rem]">
              <Suspense fallback={<JoinLoading />}>
                <JoinAgain searchParams={searchParams} />
              </Suspense>
            </div>
          </div>
          <div>
            <p className="font-display text-xl text-ink-900">Capital at risk</p>
            <p className="mt-2 text-ink-700">Investors can lose some or all of the money they lend, and a good record does not mean the next loan will be repaid. Get independent legal and financial advice first.</p>
            <Link href="/demo" className={cx(LINK, "mt-4 inline-flex items-center gap-2")}>
              Try it with made-up people <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </AdvertPage>
  );
}
