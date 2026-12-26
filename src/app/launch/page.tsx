import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BRAND } from "@/lib/brand";
import type { ListSide } from "@/lib/email-list";
import { Join, JoinLoading, LateLoan } from "@/components/email-list";
import { Photo } from "@/components/market/primitives";
import { AdvertPage } from "@/components/site-chrome";

const title = "Planned launch: early 2027";
const description = "A record of private property loans that the operator and the investor both confirm. We plan to launch in early 2027. Capital lent is at risk.";

export const metadata: Metadata = { title, description, openGraph: { title: `${BRAND}. ${title}`, description } };

const H3 = "font-display text-xl text-ink-900";

/** Where the choice starts, from the address in the advert. Anything else leaves it open. */
async function pickedFrom(searchParams: PageProps<"/launch">["searchParams"]): Promise<ListSide | undefined> {
  const { as } = await searchParams;
  return as === "investor" ? "lender" : as === "operator" ? "operator" : undefined;
}

export default function LaunchPage({ searchParams }: PageProps<"/launch">) {
  return (
    <AdvertPage>
      <section className="wrap grid gap-x-16 gap-y-12 pb-14 pt-7 lg:grid-cols-[1fr_1.05fr] lg:pb-20 lg:pt-14">
        <div>
          <h1 className="max-w-[17ch] font-display text-[2.1rem] leading-[1.06] text-ink-900 sm:text-[3.1rem]">Private property loans, on a record both sides confirm.</h1>
          <p className="mt-4 max-w-[33rem] text-lg leading-relaxed text-ink-600">
            {BRAND} is for property operators who borrow privately, and the investors who lend to them. We plan to <strong className="font-semibold text-ink-900">launch in early&nbsp;2027</strong>.
          </p>
          <div className="mt-6 max-w-[31rem]">
            <Suspense fallback={<JoinLoading />}>
              <Join picked={pickedFrom(searchParams)} />
            </Suspense>
          </div>
        </div>
        <div>
          <div className="aspect-[16/10] overflow-hidden rounded-2xl bg-paper-2">
            <Photo stem="hero-roofs" alt="" size="lg" priority sizes="(min-width: 1024px) 38rem, 100vw" />
          </div>
          <LateLoan className="relative mx-2 -mt-24 sm:mx-10 sm:-mt-32" />
        </div>
      </section>

      <section aria-labelledby="h-building" className="border-t border-line bg-paper py-12 lg:py-16">
        <div className="wrap grid gap-x-16 gap-y-8 lg:grid-cols-[1fr_1.05fr]">
          <div>
            <h2 id="h-building" className="font-display text-[1.75rem] leading-[1.1] text-ink-900 sm:text-[2.25rem]">
              What we are building
            </h2>
            <p className="mt-4 max-w-[33rem] text-lg leading-relaxed text-ink-600">
              A website where the operator records each loan and the investor confirms it: the amount, the date it was due and the date it was paid back. If they disagree, the record says so.
            </p>
            <p className="mt-4">
              <Link href="/demo" className="font-medium text-ink-900 underline decoration-ink-300 underline-offset-4 hover:decoration-ink-900">
                Try the demo with example people
              </Link>
            </p>
          </div>
          <div className="grid content-start gap-7">
            <div>
              <h3 className={H3}>For investors</h3>
              <p className="mt-1.5 text-ink-700">When an operator shares their record with you, see which of the loans on it were repaid, which were late, and whether the lender agrees. Operators may not have recorded every loan, so ask about the rest.</p>
            </div>
            <div>
              <h3 className={H3}>For property operators</h3>
              <p className="mt-1.5 text-ink-700">Keep your private loans in one place. When a lender confirms you paid them back, you have more than your own word to show the next one.</p>
            </div>
            <p className="border-t border-line pt-5 text-ink-700">You agree the loan between yourselves. We never hold or move money. Investors can lose some or all of the money they lend, and a good record does not mean the next loan will be repaid. Get independent legal and financial advice first.</p>
          </div>
        </div>
      </section>
    </AdvertPage>
  );
}
