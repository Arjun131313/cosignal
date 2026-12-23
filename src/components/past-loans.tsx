import { formatDate, formatMonth, formatPounds } from "@/lib/format";
import type { PastLoanResult, PastLoanState } from "@/lib/database.types";
import { PAST_RESULT, PAST_STATE, pastLoanTotals } from "@/lib/past-loans";
import { TonePill } from "./deal-ui";
import { Card, SectionTitle } from "./ui";

export type PastLoanLine = { amount: number; start: string; due: string; state: PastLoanState; result: PastLoanResult | null };

/** Always its own card, below the loan records, so the two are never read as one figure. */
export function PastLoansCard({ loans, monthOnly, aside }: { loans: PastLoanLine[]; monthOnly?: boolean; aside?: React.ReactNode }) {
  const t = pastLoanTotals(loans);
  const day = monthOnly ? formatMonth : formatDate;
  return (
    <Card>
      <SectionTitle aside={aside}>Past loans, written down afterwards</SectionTitle>
      <p className="max-w-3xl text-sm text-ink-700">
        The operator listed these after they ended. They are not part of the figures from loan records. {t.both} of {t.all} {t.all === 1 ? "has" : "have"} the same answer from both sides
        {t.both > 0 ? `: ${t.bothByDue} repaid by the due date, ${t.bothLate} repaid late, ${t.bothNotRepaid} not repaid in full` : ""}.
        {t.differ > 0 && ` The two sides gave different answers on ${t.differ}.`} An operator may not have listed every loan.
      </p>
      <p className="mt-2 max-w-3xl text-xs text-ink-500">
        The lender was asked only whether each loan was repaid, and when. Dates up to 14 days apart count as the same, and we use the lender&apos;s. We have not checked bank records or documents, and this is not a credit check.
        {monthOnly && " Amounts are rounded to the nearest £5,000 (never below £5,000) and dates to the month."}
      </p>
      <div className="relative mt-4 overflow-x-auto" role="region" aria-label="Past loans" tabIndex={0}>
        <table className="stack w-full text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs text-ink-500">
              {["Amount", "Started", "Due back", "What happened", "How we know"].map((h) => (
                <th key={h} scope="col" className="py-2 pr-4 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loans.map((l, i) => (
              <tr key={i} className="border-b border-line/70 last:border-b-0">
                <th scope="row" className="num py-2.5 pr-4 text-left font-semibold text-ink-900">{formatPounds(l.amount)}</th>
                <td data-label="Started" className="py-2.5 pr-4 text-ink-700">{day(l.start)}</td>
                <td data-label="Due back" className="py-2.5 pr-4 text-ink-700">{day(l.due)}</td>
                <td data-label="What happened" className="py-2.5 pr-4 text-ink-700">
                  {l.result ? PAST_RESULT[l.result] : l.state === "self_reported" ? "The operator has answered. We show it once the investor has too" : "Not recorded"}
                  {l.state === "differ" && ", says the operator. The lender gave a different answer or date, or does not recognise the loan"}
                </td>
                <td data-label="How we know" className="py-2.5">
                  <TonePill tone={PAST_STATE[l.state].tone}>{PAST_STATE[l.state].label}</TonePill>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
