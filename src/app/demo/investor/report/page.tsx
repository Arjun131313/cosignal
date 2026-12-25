import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PrintButton } from "@/app/app/reports/print-button";
import { PublicPage } from "@/components/site-chrome";
import { PageSkeleton, buttonClass, cx } from "@/components/ui";
import { formatDate, formatPounds } from "@/lib/format";
import { REPORT_MONTHS, investorReport } from "@/lib/investor-report";

export const metadata: Metadata = {
  title: "Investor monthly report (demonstration)",
  description: "A made-up monthly report for an investor: what is lent, what is due and what happened. Fictional data only.",
};

const monthName = (m: string) => new Date(`${m}-01`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "Europe/London" });

export default function InvestorReportPage({ searchParams }: PageProps<"/demo/investor/report">) {
  return (
    <PublicPage>
      <Suspense fallback={<div className="wrap py-10"><PageSkeleton label="Loading the report" /></div>}>
        <Report searchParams={searchParams} />
      </Suspense>
    </PublicPage>
  );
}

async function Report({ searchParams }: Pick<PageProps<"/demo/investor/report">, "searchParams">) {
  const asked = (await searchParams).month;
  const r = investorReport(typeof asked === "string" ? asked : "") ?? investorReport(REPORT_MONTHS[0])!;
  return (
    <div className="wrap max-w-4xl pb-16 pt-8">
      <Link href="/demo/investor" className="text-sm font-semibold text-brick-600 hover:underline print:hidden">
        Back to the investor dashboard
      </Link>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[2rem] leading-tight text-ink-900">Monthly report, {monthName(r.month)}</h1>
          <p className="mt-1 text-ink-600">
            Sam Ellery, a fictional investor. Figures as at {formatDate(r.asAt)}
            {r.finished ? "." : ", so this month is not finished."}
          </p>
        </div>
        <span className="print:hidden">
          <PrintButton />
        </span>
      </div>
      <nav aria-label="Choose a month" className="mt-5 flex flex-wrap gap-2 print:hidden">
        {REPORT_MONTHS.map((m) => (
          <Link key={m} href={`/demo/investor/report?month=${m}`} aria-current={m === r.month ? "page" : undefined} className={cx(buttonClass(m === r.month ? "primary" : "secondary", "sm"))}>
            {monthName(m)}
          </Link>
        ))}
      </nav>

      <dl className="mt-8 grid gap-6 border-y border-line py-5 sm:grid-cols-3" data-testid="report-totals">
        {[
          ["Capital lent, live loans", r.lent, `${r.loans.length} loans`],
          ["Newly lent this month", r.newlyLent, null],
          ["Capital repaid this month", r.repaid, null],
        ].map(([k, v, note]) => (
          <div key={String(k)}>
            <dt className="text-sm text-ink-600">{k}</dt>
            <dd className="num mt-1 text-2xl font-semibold text-ink-900">{formatPounds(Number(v))}</dd>
            {note && <dd className="text-sm text-ink-600">{note}</dd>}
          </div>
        ))}
      </dl>

      <section aria-labelledby="h-live" className="mt-10">
        <h2 id="h-live" className="text-xl font-semibold text-ink-900">Your live loans</h2>
        <table className="stack mt-3 w-full text-left text-sm">
          <thead>
            <tr className="border-b border-line text-ink-600">
              <th scope="col" className="py-2 pr-4 font-medium">Project</th>
              <th scope="col" className="py-2 pr-4 font-medium">Operator</th>
              <th scope="col" className="py-2 pr-4 font-medium">Capital</th>
              <th scope="col" className="py-2 font-medium">Due back</th>
            </tr>
          </thead>
          <tbody>
            {r.loans.map((l) => (
              <tr key={l.id} className="border-b border-line">
                <td data-label="Project" className="py-3 pr-4 text-ink-900">{l.project}{l.lentThisMonth && " (new this month)"}</td>
                <td data-label="Operator" className="py-3 pr-4 text-ink-700">{l.operator}</td>
                <td data-label="Capital" className="num py-3 pr-4 text-ink-900">{formatPounds(l.capital)}</td>
                <td data-label="Due back" className="py-3 text-ink-900">{formatDate(l.due)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-sm text-ink-700">
          {r.dueSoon.length ? `Due within 90 days: ${r.dueSoon.map((l) => `${formatPounds(l.capital)} on ${formatDate(l.due)} (${l.project})`).join(", ")}.` : "Nothing is due within 90 days of this date."}
        </p>
      </section>

      <section aria-labelledby="h-happened" className="mt-10">
        <h2 id="h-happened" className="text-xl font-semibold text-ink-900">What happened</h2>
        {r.events.length ? (
          <ul className="mt-3 space-y-2">
            {r.events.map((e) => (
              <li key={e.date + e.text} className="text-ink-800">
                <span className="text-sm text-ink-600">{formatDate(e.date)}: </span>
                {e.text}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-ink-700">Nothing is recorded in the demonstration for this month.</p>
        )}
      </section>

      {r.waiting && (
        <section aria-labelledby="h-waiting" className="mt-10">
          <h2 id="h-waiting" className="text-xl font-semibold text-ink-900">Confirmed by one side only</h2>
          <ul className="mt-3 space-y-1 text-ink-800">
            {r.waiting.map((w) => (
              <li key={w.loan + w.step}>
                {w.loan}: {w.step}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm text-ink-600">These come from the demonstration as it starts. Anything you confirmed in this browser shows on the dashboard, not here.</p>
        </section>
      )}

      <p className="mt-10 border-t border-line pt-4 text-sm text-ink-600">
        This lists what was recorded. It leaves out interest, which stays between you and each operator, and it is not a valuation, a tax statement or advice. You could lose some or all of the money you lend.
      </p>
    </div>
  );
}
