import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import { Suspense } from "react";
import { BENEFITS, type Benefit } from "@/lib/benefits";
import { BRAND } from "@/lib/brand";
import type { ListSide } from "@/lib/email-list";
import { openList } from "@/lib/email-list-open";
import { FOUNDING_PLACES } from "@/lib/pricing";
import { Join, JoinLoading } from "@/components/email-list";
import { EagerPhoto } from "@/components/market/eager-photo";
import { Photo } from "@/components/market/primitives";
import { AdvertPage } from "@/components/site-chrome";
import { buttonClass, cx } from "@/components/ui";
import { InvestorChecks } from "./investor-checks";
import { LookRound } from "./look-round";
import { SharedRecord } from "./shared-record";

const title = "Check the record before you lend";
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

const H2 = "font-display text-[2rem] leading-[1.08] text-ink-900 text-balance sm:text-[2.75rem]";
const LEDE = "mt-4 max-w-[40rem] text-lg leading-relaxed text-ink-600";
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
        <Join key={side} side={side} choose risk={false} notice={false} />
        {/* Who holds the address has its own page (founder, 27 December 2026). This link has to stay beside the form. */}
        <p className="mt-4 text-xs text-ink-600 sm:text-sm">
          Free for investors. We never hold or move money.{" "}
          <Link href="/early-access/privacy" className="underline decoration-ink-300 underline-offset-2 hover:text-ink-900">
            Privacy
          </Link>
        </p>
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

const PANELS = [
  { side: "lender", id: "for-investors", tab: "For investors", photo: "terrace-walk", at: "object-[60%_70%]" },
  { side: "operator", id: "for-operators", tab: "For operators", photo: "reno-extension", at: "object-center" },
] as const;

/** Plain lines, not a grid of icons: the title is what people skim, the sentence is there if they stop. */
function Reasons({ items }: { items: readonly Benefit[] }) {
  return (
    <ul className="divide-y divide-line">
      {items.map((b) => (
        <li key={b.key} className="grid gap-x-8 gap-y-1 py-4 sm:grid-cols-[15rem_1fr] lg:py-5">
          <span className="font-semibold leading-snug text-ink-900 max-sm:text-lg">{b.t}</span>
          <span className="leading-relaxed text-ink-600">{b.d}</span>
        </li>
      ))}
    </ul>
  );
}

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
            <div className="grid gap-x-16 gap-y-8 lg:grid-cols-[1.75fr_1fr]">
              <div>
                <h2 className={cx(H2, "max-w-[20ch]")}>{b.title}</h2>
                <p className={LEDE}>This is what we are building for launch. Introductions stay off until we have written specialist regulatory advice.</p>
                <div className="mt-7 border-y border-line">
                  <Reasons items={b.top} />
                  <details className="group/more border-t border-line">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-semibold text-ink-900 max-sm:text-lg [&::-webkit-details-marker]:hidden">
                      {b.more.length} more reasons to join
                      <Plus size={20} aria-hidden="true" className="shrink-0 text-ink-500 transition-transform duration-200 group-open/more:rotate-45" />
                    </summary>
                    <div className="border-t border-line">
                      <Reasons items={b.more} />
                    </div>
                  </details>
                </div>
              </div>
              <div className="overflow-hidden rounded-2xl bg-paper-2 max-lg:hidden lg:max-h-[44rem]">
                <Photo stem={p.photo} alt="" size="lg" sizes="26rem" className={p.at} />
              </div>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-4">
              <Link href={JOIN[p.side].href} className={buttonClass("primary", "lg", "max-sm:w-full")}>
                {JOIN[p.side].label}
              </Link>
              {p.side === "operator" && <p className="max-w-[38rem] text-sm text-ink-700">Planned price: £40 a month before any VAT for the first {FOUNDING_PLACES} operators.</p>}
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

/** What we will not do, for anybody. Each one is a rule in the product. */
const PROMISES = [
  { t: "Nobody can buy a better record.", d: "Paying us changes nothing about a check, a record or a review." },
  { t: "Bad news stays where people can see it.", d: "An operator cannot hide a late repayment, default or dispute recorded here." },
  { t: "Every review comes from a confirmed loan.", d: "Nobody can leave one until both people have confirmed the repayment. Ask about the loans that went wrong too." },
  { t: "We never hold or move money.", d: "It goes straight from investor to operator, under a contract they agree between themselves." },
] as const;

const QUESTIONS = [
  { q: "What can I do today?", a: `Join the email list, read the guides and try the site with made-up people and projects. We plan to open ${BRAND} in early 2027. Finding and contacting real people stays switched off until we have specialist regulatory advice in writing, so that part may open later.`, demo: true },
  { q: "Does passing the checks mean somebody is safe to lend to?", a: "No. A check shows who somebody is and what we looked at on the day. It is not a credit check or a guarantee, and it cannot tell you whether a loan will be repaid." },
  { q: "What will you check about operators?", a: "Their identity, email address and phone number, the public record of their company, their authority to act for it, and public records for some of their past projects. We do not check credit or criminal records." },
  { q: "What will it cost?", a: `Nothing for investors. Operators will pay one monthly fee, planned at £40 before any VAT for the first ${FOUNDING_PLACES}, and £59, £99 or £149 for plans after that. There is no commission, introduction fee or success fee.` },
] as const;

export default function LaunchPage({ searchParams }: PageProps<"/launch">) {
  return (
    <AdvertPage note="Launching early 2027">
      <section className="relative">
        <div className="h-32 bg-paper-2 sm:h-64 lg:absolute lg:inset-y-0 lg:right-0 lg:h-auto lg:w-1/2">
          {/* Phones get a small crop of the two front doors, a quarter of the size of the full photo. */}
          <picture>
            <source media="(max-width: 1023px)" srcSet="/photos/grey-house-phone.webp" />
            <EagerPhoto src="/photos/grey-house.webp" alt="" decoding="async" className="h-full w-full object-cover object-[center_70%] lg:object-[72%_88%]" />
          </picture>
        </div>
        <div className="wrap">
          <div className="pb-11 pt-7 lg:flex lg:min-h-[36rem] lg:w-1/2 lg:flex-col lg:justify-center lg:py-14 lg:pr-16">
            <h1 className="font-display text-[2.2rem] leading-[1.05] text-ink-900 sm:text-[3.25rem] lg:text-[3.4rem]">
              Anyone can say they repay their loans. We ask the person who lent the money.
            </h1>
            <p className="mt-5 max-w-[33rem] text-lg leading-relaxed text-ink-600 lg:text-xl lg:leading-relaxed">
              {BRAND} will bring private investors and property operators together, with checks on both sides and a record of every loan they confirm.
            </p>
            <div id="join" className="mt-7 scroll-mt-6">
              <Suspense fallback={<JoinLoading />}>
                <JoinHere searchParams={searchParams} />
              </Suspense>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="h-record" className="border-t border-line py-14 lg:py-24">
        <div className="wrap">
          <div className="lg:text-center">
            <h2 id="h-record" className={H2}>
              One loan, confirmed from both sides
            </h2>
            <p className={cx(LEDE, "lg:mx-auto")}>The operator and the investor can each confirm every step from their own account. You see where they agree, and where nobody has backed it up.</p>
          </div>
          <SharedRecord />
        </div>
      </section>

      <section aria-label="Benefits for each side" className="border-t border-line py-14 lg:py-24">
        <div className="wrap">
          <Suspense fallback={<Benefits />}>
            <BenefitsFor searchParams={searchParams} />
          </Suspense>
        </div>
      </section>

      <section aria-labelledby="h-look" className="border-t border-line py-14 lg:py-24">
        <div className="wrap">
          <h2 id="h-look" className={H2}>
            Look round before you join
          </h2>
          <p className={LEDE}>You can try the example marketplace now. Search, filter, compare and open every project. The people, projects and figures are all made up.</p>
          <LookRound />
        </div>
      </section>

      <section aria-labelledby="h-checked" className="bg-paper py-14 lg:py-24">
        <div className="wrap">
          <h2 id="h-checked" className={H2}>
            No proof of funds, no introductions
          </h2>
          <p className={LEDE}>
            Every investor will have to pass our checks before they can find a new operator. Until then they see guides and made-up examples, never the name, projects or contact details of an operator they do not already deal with. The checks are built and will open before launch.
          </p>
          <InvestorChecks />
        </div>
      </section>

      <section aria-labelledby="h-promises" className="py-14 lg:py-24">
        <div className="wrap">
          <h2 id="h-promises" className="sr-only">
            What we promise both sides
          </h2>
          <dl className="grid gap-9 lg:gap-0 lg:divide-y lg:divide-line">
            {PROMISES.map((x) => (
              <div key={x.t} className="grid gap-x-16 gap-y-2 lg:grid-cols-[1.5fr_1fr] lg:items-baseline lg:py-8 lg:first:pt-0 lg:last:pb-0">
                <dt className="font-display text-[1.6rem] leading-[1.12] text-ink-900 text-balance lg:text-[2.4rem]">{x.t}</dt>
                <dd className="text-lg leading-relaxed text-ink-600">{x.d}</dd>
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
                <div className="max-w-[62ch] pb-5 leading-relaxed text-ink-700">
                  <p>{x.a}</p>
                  {"demo" in x && (
                    <Link href="/demo" className={cx(LINK, "mt-3 inline-flex items-center gap-2")}>
                      Try it with made-up people <ArrowRight size={18} aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>
    </AdvertPage>
  );
}
