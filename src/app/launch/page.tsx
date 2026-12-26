import type { Metadata } from "next";
import Link from "next/link";
import { Check } from "lucide-react";
import { Suspense } from "react";
import { BRAND } from "@/lib/brand";
import type { ListSide } from "@/lib/email-list";
import { EXAMPLE_LOANS, EXAMPLE_OPERATOR } from "@/lib/demo-data";
import { formatDate, formatPounds } from "@/lib/format";
import { Join, JoinLoading } from "@/components/email-list";
import { Photo, Portrait } from "@/components/market/primitives";
import { AdvertPage } from "@/components/site-chrome";
import { buttonClass } from "@/components/ui";

const title = "Planned launch: early 2027";
const description = "A record of private property loans that the operator and the investor both confirm. We plan to launch in early 2027. Capital lent is at risk.";

export const metadata: Metadata = { title, description, openGraph: { title: `${BRAND}. ${title}`, description } };

/** Where the choice starts, from the address in the advert. Anything else leaves it open. */
async function pickedFrom(searchParams: PageProps<"/launch">["searchParams"]): Promise<ListSide | undefined> {
  const { as } = await searchParams;
  return as === "investor" ? "lender" : as === "operator" ? "operator" : undefined;
}

const H2 = "font-display text-[2rem] leading-[1.06] text-ink-900 sm:text-[2.75rem]";

/** A made-up loan that both sides confirmed, told in the order it happened. */
const LOAN = EXAMPLE_LOANS.find((l) => l.ref === "L12")!;
const STEPS = [
  { t: "Loan agreed", d: formatPounds(LOAN.amountPounds) },
  { t: "Money sent", d: formatDate(LOAN.started) },
  { t: "Due back", d: formatDate(LOAN.due) },
  { t: "Paid back in full", d: "On time" },
];

const SIDES = [
  { t: "If you invest", photo: "redbrick-villa", d: "When an operator shares their record with you, see which of the loans on it were repaid, which were late, and whether the lender agrees. Operators may not have recorded every loan, so ask about the rest." },
  { t: "If you are a property operator", photo: "reno-extension", d: "Keep your private loans in one place. When a lender confirms you paid them back, you have more than your own word to show the next one." },
];

function Person({ slug, who, does }: { slug: string; who: string; does: string }) {
  return (
    <div className="min-w-0">
      <Portrait slug={slug} className="aspect-square w-full rounded-2xl lg:aspect-[4/5]" />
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
    <figure className="mt-10 lg:mt-14">
      <div className="grid grid-cols-2 gap-x-4 gap-y-6 lg:grid-cols-[15rem_1fr_15rem] lg:gap-x-10">
        <Person slug="fernhollow" who="The operator" does="Borrowed the money" />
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
          <p className="mx-auto mt-5 max-w-[34rem] text-center text-ink-700">A tick means that person confirmed it. We have not checked it ourselves. This loan was repaid on time, but not every loan is, and investors can lose money.</p>
        </div>
        <Person slug="aisha-rahman" who="The investor" does="Lent the money" />
      </div>
      <figcaption className="mt-6 text-sm text-ink-600">
        A made-up loan to {EXAMPLE_OPERATOR.name}, a fictional company. The portraits are computer-generated and show nobody real.
      </figcaption>
    </figure>
  );
}

export default function LaunchPage({ searchParams }: PageProps<"/launch">) {
  return (
    <AdvertPage note="Launching early 2027">
      <section className="relative">
        <div className="h-44 bg-paper-2 sm:h-64 lg:absolute lg:inset-y-0 lg:right-0 lg:h-auto lg:w-1/2">
          <Photo stem="grey-house" alt="" size="lg" priority sizes="(min-width: 1024px) 50vw, 100vw" className="object-[72%_88%]" />
        </div>
        <div className="wrap">
          <div className="pb-12 pt-7 lg:w-1/2 lg:py-14 lg:pr-20">
            <h1 className="font-display text-[2.6rem] leading-none text-ink-900 sm:text-[4rem] lg:text-[4.25rem]">Property lending, on the record.</h1>
            <p className="mt-5 max-w-[31rem] text-lg leading-relaxed text-ink-600 lg:text-xl lg:leading-relaxed">
              One shared record of a private property loan, confirmed by the operator who borrows and the investor who lends. We plan to launch in early&nbsp;2027.
            </p>
            <div id="join" className="mt-7 max-w-[31rem]">
              <Suspense fallback={<JoinLoading />}>
                <Join picked={pickedFrom(searchParams)} />
              </Suspense>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="h-building" className="bg-paper py-14 lg:py-24">
        <div className="wrap">
          <h2 id="h-building" className={H2}>
            What we are building
          </h2>
          <p className="mt-4 max-w-[46rem] text-lg leading-relaxed text-ink-600">
            A website where both people in a loan confirm each step. If a payment is late or they disagree, the record says so, and neither of them can take it off.
          </p>
          <SharedRecord />
        </div>
      </section>

      <section aria-label="Who it is for" className="py-14 lg:py-24">
        <div className="wrap">
          <div className="grid gap-x-10 gap-y-12 md:grid-cols-2">
            {SIDES.map((s) => (
              <div key={s.t}>
                <div className="aspect-[3/2] overflow-hidden rounded-2xl bg-paper-2">
                  <Photo stem={s.photo} alt="" size="lg" sizes="(min-width: 768px) 38rem, 100vw" />
                </div>
                <h2 className="mt-6 font-display text-2xl text-ink-900">{s.t}</h2>
                <p className="mt-2 max-w-[34rem] text-lg leading-relaxed text-ink-600">{s.d}</p>
              </div>
            ))}
          </div>
          <div className="mt-12 flex flex-wrap items-center justify-between gap-x-12 gap-y-6 border-t border-line pt-8">
            <p className="max-w-[44rem] text-ink-700">
              You agree the loan between yourselves. We never hold or move money. Investors can lose some or all of the money they lend, and a good record does not mean the next loan will be repaid. Get independent legal and financial advice first.
            </p>
            <Link href="/demo" className={buttonClass("secondary", "lg")}>
              Try the demo
            </Link>
          </div>
        </div>
      </section>
    </AdvertPage>
  );
}
