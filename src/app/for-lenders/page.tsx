import type { Metadata } from "next";
import Link from "next/link";
import { PublicPage } from "@/components/site-chrome";
import { PageH2 } from "@/components/audience";
import { AllBenefits } from "@/components/benefits";
import { EmailListLink } from "@/components/email-list";
import { LiveVersusDemo, Rows } from "@/components/proposition";
import { TwoKeys } from "@/components/two-keys";
import { buttonClass } from "@/components/ui";
import { EXAMPLE_LOANS, EXAMPLE_OPERATOR, OUTCOME_LABELS } from "@/lib/demo-data";
import { formatDate, formatPounds } from "@/lib/format";
import { BETA_NOTE } from "@/lib/proposition";

export const metadata: Metadata = {
  title: "For capital investors",
  description: "Look into property operators and their developments, and see how each part of a track record is known. Capital lent is at risk.",
};

/** One of each kind: repaid on time, repaid late, self-reported and not yet due. */
const SHOWN = ["L12", "L11", "L09", "L20"].map((ref) => EXAMPLE_LOANS.find((l) => l.ref === ref)!);

const QUESTIONS = [
  { t: "Who says the last loan was repaid?", d: "Each figure tells you whether the operator typed it in or the other side confirmed it too. We plan to check loans against documents, but do not yet." },
  { t: "What if the operator says something I disagree with?", d: "Say so on the step. It shows as disputed for both of you, and it cannot be marked complete until you confirm it." },
  { t: "Can they take a late payment off?", d: "Not on a loan you have both joined. A missed due date, a reported delay or a dispute stays there, even if the operator closes their account." },
  { t: "What can they see about me?", d: "Your name, the loan you share and the messages you send them. If your name changes or we pause your account, they are told that too. They never see your bank balances or your answers about yourself as an investor." },
];

export default function ForInvestorsPage() {
  return (
    <PublicPage>
      <section className="wrap pb-12 pt-10 lg:pb-16 lg:pt-16">
        <h1 className="max-w-[18ch] font-display text-[2.4rem] leading-[1.03] text-ink-900 sm:text-[3.4rem]">Find property operators and check their records.</h1>
        <p className="mt-6 max-w-[38rem] text-lg leading-relaxed text-ink-600">
          For people who lend their own money to property projects. See what was repaid, what was late and what both sides confirmed. Browsing operators is a demonstration today. Free for investors.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/demo/investor" className={buttonClass("primary", "lg")}>
            Try it as an investor
          </Link>
          <Link href="/sign-up" className={buttonClass("secondary", "lg")}>
            Join with an invitation
          </Link>
        </div>
        <p className="mt-4 text-sm text-ink-600">{BETA_NOTE}</p>
        <EmailListLink />
      </section>

      <section aria-labelledby="h-record" className="border-y border-line bg-paper py-12 lg:py-20">
        <div className="wrap">
          <PageH2 id="h-record" sub={`Four of the ${EXAMPLE_LOANS.length} loans on the record of ${EXAMPLE_OPERATOR.name}, a fictional operator.`}>
            The late one stays on the list
          </PageH2>
          <table className="stack w-full text-left">
            <thead className="text-sm text-ink-600">
              <tr>
                {["Loan", "Amount", "Due", "What happened", "Who confirmed it"].map((h) => (
                  <th key={h} scope="col" className="pb-3 pr-6 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line border-y border-line">
              {SHOWN.map((l) => (
                <tr key={l.ref}>
                  <th scope="row" className="py-4 pr-6 font-semibold text-ink-900">
                    {l.project}
                  </th>
                  <td data-label="Amount" className="num py-4 pr-6">
                    {formatPounds(l.amountPounds)}
                  </td>
                  <td data-label="Due" className="num whitespace-nowrap py-4 pr-6">
                    {formatDate(l.due)}
                  </td>
                  <td data-label="What happened" className={l.outcome === "repaid_late" ? "py-4 pr-6 font-semibold text-amber-700" : "py-4 pr-6"}>
                    {OUTCOME_LABELS[l.outcome]}
                    {l.monthsLate ? `, by about ${l.monthsLate === 1 ? "a month" : `${l.monthsLate} months`}` : ""}
                  </td>
                  <td data-label="Who confirmed it" className="py-4">
                    <span className="inline-flex items-center gap-2.5">
                      {l.basis === "self_reported" ? <span aria-hidden="true" className="h-2 w-2 rounded-full bg-ink-400" /> : <TwoKeys op inv />}
                      {l.basis === "self_reported" ? "Self-reported by the operator" : "Both sides"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-5">
            <Link href="/sample-profile" className="font-semibold text-ink-900 underline decoration-ink-300 underline-offset-4 hover:decoration-ink-900">
              See the whole record
            </Link>
          </p>
        </div>
      </section>

      <section aria-labelledby="benefits" className="wrap pt-12 lg:pt-20">
        <PageH2 id="benefits">What you get as an investor</PageH2>
        <AllBenefits side="lender" />
      </section>

      <section aria-labelledby="questions" className="wrap py-12 lg:py-20">
        <PageH2 id="questions">What investors ask</PageH2>
        <Rows items={QUESTIONS} />
      </section>

      <section aria-labelledby="h-live" className="wrap pb-14 lg:pb-24">
        <PageH2 id="h-live">What works today</PageH2>
        <LiveVersusDemo />
        <p className="mt-8 max-w-3xl text-ink-700">
          You can lose some or all of the money you lend, and a good track record does not mean future loans will be repaid. We do not check credit, set interest rates or say whether a loan suits you. Get
          independent legal and financial advice before lending.
        </p>
      </section>
    </PublicPage>
  );
}
