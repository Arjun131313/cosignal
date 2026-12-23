import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Download } from "lucide-react";
import { formatDate } from "@/lib/format";
import { formatPence, parseTaxYear, taxYear, taxYearDates, taxYearLabel, yearSummary } from "@/lib/lending";
import { requireMember } from "@/lib/session";
import { Card, Notice, PageHeader, PageSkeleton, buttonClass } from "@/components/ui";
import { PrintButton } from "@/app/app/reports/print-button";
import { loadLending } from "../data";

export const metadata: Metadata = { title: "Yearly lending summary" };

async function Content({ searchParams }: PageProps<"/app/lending/summary">) {
  const { supabase, ctx } = await requireMember("/app/lending/summary");
  const thisYear = taxYear(new Date().toISOString().slice(0, 10));
  const year = parseTaxYear((await searchParams).year, thisYear);
  const { failed, receipts, about } = await loadLending(supabase);
  const s = yearSummary(receipts, year, about);
  return (
    <>
      <PageHeader
        title={`Lending summary, ${taxYearLabel(year)}`}
        sub={`${taxYearDates(year)}.${ctx.fullName ? ` ${ctx.fullName}.` : ""} Payments received, as you typed them in.`}
        actions={
          s.loans.length ? (
            <div className="flex flex-wrap gap-2 print:hidden">
              <PrintButton />
              <a href={`/app/lending/summary/file?year=${year}`} download className={buttonClass("secondary")}>
                <Download size={16} aria-hidden="true" /> Spreadsheet file
              </a>
            </div>
          ) : undefined
        }
      />
      <nav aria-label="Choose a tax year" className="mb-6 flex flex-wrap items-center gap-3 print:hidden">
        <Link href={`/app/lending/summary?year=${year - 1}`} className={buttonClass("secondary", "sm")}>
          Previous year
        </Link>
        {year < thisYear && (
          <Link href={`/app/lending/summary?year=${year + 1}`} className={buttonClass("secondary", "sm")}>
            Next year
          </Link>
        )}
        <Link href="/app/lending" className="text-sm font-semibold underline underline-offset-2">
          Back to my lending
        </Link>
      </nav>
      {failed ? (
        <Notice kind="warn">Your summary could not be loaded. Please try again.</Notice>
      ) : s.loans.length ? (
        <Card>
          <table className="stack w-full text-sm">
            <caption className="sr-only">Payments received in the {taxYearLabel(year)}, by loan</caption>
            <thead>
              <tr className="border-b border-line text-left text-xs text-ink-500">
                <th scope="col" className="py-2 pr-4 font-medium">Loan</th>
                <th scope="col" className="py-2 pr-4 font-medium">Received</th>
                <th scope="col" className="py-2 pr-4 text-right font-medium">Capital</th>
                <th scope="col" className="py-2 text-right font-medium">Interest</th>
              </tr>
            </thead>
            <tbody>
              {s.loans.map((l) => (
                <tr key={l.dealId} className="border-b border-line/70 align-top">
                  <th scope="row" className="py-2.5 pr-4 text-left font-normal">
                    <span className="font-semibold text-ink-900">{l.title}</span>
                    {l.operator && <span className="block text-xs text-ink-500">{l.operator}</span>}
                  </th>
                  <td data-label="Received" className="py-2.5 pr-4 text-ink-700">{l.payments.map((p) => formatDate(p.received_on)).join(", ")}</td>
                  <td data-label="Capital" className="num py-2.5 pr-4 text-right">{formatPence(l.capital)}</td>
                  <td data-label="Interest" className="num py-2.5 text-right">{formatPence(l.interest)}</td>
                </tr>
              ))}
              <tr className="font-semibold">
                <th scope="row" className="py-2.5 pr-4 text-left">Total</th>
                <td className="py-2.5 pr-4" />
                <td data-label="Capital" className="num py-2.5 pr-4 text-right">{formatPence(s.capital)}</td>
                <td data-label="Interest" className="num py-2.5 text-right">{formatPence(s.interest)}</td>
              </tr>
            </tbody>
          </table>
        </Card>
      ) : (
        <Card className="border-dashed text-center">
          <p className="font-semibold text-ink-900">No payments noted for this tax year</p>
          <p className="mt-1 text-sm text-ink-700">Add payments you received on your lending page and they appear here.</p>
        </Card>
      )}
      <p className="mt-6 max-w-3xl text-xs text-ink-500">
        These are your own notes. We have not checked them against a bank account, and the operator has not confirmed them. This is not a tax calculation or tax advice: ask an accountant what to declare. We never hold or move money.
      </p>
    </>
  );
}

export default function LendingSummaryPage(props: PageProps<"/app/lending/summary">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content {...props} />
    </Suspense>
  );
}
