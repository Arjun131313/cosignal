import type { Metadata } from "next";
import Link from "next/link";
import { PrintButton } from "@/app/app/reports/print-button";
import { RecordCheck } from "@/components/market/record-check";
import { PublicPage } from "@/components/site-chrome";
import { recordCode, validUntil } from "@/lib/dated-record";
import { DEMO_AS_AT } from "@/lib/follow-up";
import { formatDate, formatPounds } from "@/lib/format";
import { operatorBySlug } from "@/lib/marketplace";

export const metadata: Metadata = {
  title: "Dated track record (demonstration)",
  description: "A made-up track record to print, with the date it was made, the date it stops being current and a code to check it. Fictional data only.",
};

export default function DatedRecordPage() {
  const o = operatorBySlug("fernhollow")!;
  const total = (x: typeof o.raised) => x.self + x.both + x.verified;
  const money: [string, typeof o.raised][] = [
    ["Capital borrowed", o.raised],
    ["Capital repaid", o.repaid],
  ];
  const counts: [string, string][] = [
    ["Projects completed", String(o.completed)],
    ["Repaid on time", `${o.repaidOnTime} of ${o.loansDue} loans that reached their due date`],
    ["Repaid late", String(o.lateRepayments)],
    ["Not repaid (defaults)", String(o.defaults)],
    ["Disputes", `${o.disputes.open} open, ${o.disputes.resolved} settled`],
    ["Capital still owed", formatPounds(o.outstanding)],
  ];
  return (
    <PublicPage>
      <div className="wrap max-w-4xl pb-16 pt-8">
        <Link href="/demo/operator" className="text-sm font-semibold text-brick-600 hover:underline print:hidden">
          Back to the operator dashboard
        </Link>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-[2rem] leading-tight text-ink-900">Track record of {o.company}</h1>
            <p className="mt-1 text-ink-600">Fictional company, number {o.companyNumber}.</p>
          </div>
          <span className="print:hidden">
            <PrintButton />
          </span>
        </div>
        <dl className="mt-6 grid gap-4 border-y border-line py-4 sm:grid-cols-3">
          <div>
            <dt className="text-sm text-ink-600">Made on</dt>
            <dd className="font-semibold text-ink-900">{formatDate(DEMO_AS_AT)}</dd>
          </div>
          <div>
            <dt className="text-sm text-ink-600">Do not rely on it after</dt>
            <dd className="font-semibold text-ink-900">{formatDate(validUntil(DEMO_AS_AT))}</dd>
          </div>
          <div>
            <dt className="text-sm text-ink-600">Code to check this copy</dt>
            <dd className="num font-semibold text-ink-900" data-testid="record-code">{recordCode(o, DEMO_AS_AT)}</dd>
          </div>
        </dl>
        <h2 id="h-money" className="mt-8 text-lg font-semibold text-ink-900">Money, by how it is known</h2>
        <table aria-labelledby="h-money" className="stack mt-2 w-full text-left text-sm">
          <thead>
            <tr className="border-b border-line text-ink-600">
              <th scope="col" className="py-2 pr-4 font-medium">Figure</th>
              <th scope="col" className="py-2 pr-4 font-medium">Self-reported</th>
              <th scope="col" className="py-2 pr-4 font-medium">Confirmed by both</th>
              <th scope="col" className="py-2 pr-4 font-medium">Independently verified</th>
              <th scope="col" className="py-2 font-medium">Total</th>
            </tr>
          </thead>
          <tbody>
            {money.map(([k, v]) => (
              <tr key={k} className="border-b border-line">
                <td data-label="Figure" className="py-3 pr-4 text-ink-900">{k}</td>
                <td data-label="Self-reported" className="num py-3 pr-4 text-ink-700">{formatPounds(v.self)}</td>
                <td data-label="Confirmed by both" className="num py-3 pr-4 text-ink-700">{formatPounds(v.both)}</td>
                <td data-label="Independently verified" className="num py-3 pr-4 text-ink-700">{formatPounds(v.verified)}</td>
                <td data-label="Total" className="num py-3 text-ink-900">{formatPounds(total(v))}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <dl className="mt-8 border-b border-line">
          {counts.map(([k, v]) => (
            <div key={k} className="flex flex-wrap justify-between gap-x-6 border-t border-line py-2.5 text-sm">
              <dt className="text-ink-700">{k}</dt>
              <dd className="text-ink-900">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 max-w-[70ch] text-sm text-ink-600">
          A past record does not say what will happen next. Late loans, defaults and disputes are always included. Investors are never named. This is not an offer or a recommendation.
        </p>
        <RecordCheck o={o} today={DEMO_AS_AT} />
      </div>
    </PublicPage>
  );
}
