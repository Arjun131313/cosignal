import Link from "next/link";
import type { LoanExtensionRow, RepaymentRow } from "@/lib/database.types";
import { formatDate, formatPounds } from "@/lib/format";
import { OUTCOME_LABELS } from "@/lib/demo-data";
import { monthLabel } from "@/lib/track-record";
import { dueDates } from "@/lib/repayment-plan";
import { daysUntil, maturityMonths } from "@/lib/repayments";
import { TonePill } from "./deal-ui";
import type { Tone } from "@/lib/milestones";

/** Green only once both sides have confirmed the repayment. */
export function outcomeTone(r: Pick<RepaymentRow, "outcome">): Tone {
  if (r.outcome === "overdue") return "rust";
  if (r.outcome === "repaid_late") return "amber";
  if (r.outcome === "repaid_on_time") return "signal";
  return "neutral";
}

export function sideLabel(side: RepaymentRow["my_side"]): string {
  return side === "operator" ? "You borrowed" : "You lent";
}

function whenLabel(r: RepaymentRow, today: string): string {
  const d = daysUntil(r.due_on, today);
  if (d < 0) return `${-d} ${d === -1 ? "day" : "days"} past due`;
  if (d === 0) return "Due today";
  return `In ${d} ${d === 1 ? "day" : "days"}`;
}

/** Open loans by the month they fall due. Past-due loans first. */
export function RepaymentCalendar({ rows, today }: { rows: readonly RepaymentRow[]; today: string }) {
  const months = maturityMonths(rows);
  if (months.length === 0) return <p className="text-sm text-ink-700">No open loans. Nothing is due.</p>;
  return (
    <ol className="grid gap-5" aria-label="Repayments by month">
      {months.map((m) => (
        <li key={m.key}>
          <h3 className={m.key === "overdue" ? "text-sm font-semibold text-rust-700" : "text-sm font-semibold text-ink-900"}>
            {m.key === "overdue" ? "Past due, repayment not confirmed" : monthLabel(`${m.key}-01`)}
          </h3>
          <ul className="mt-2 divide-y divide-line rounded-md border border-line bg-white">
            {m.rows.map((r) => (
              <li key={r.deal_id} className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-2.5 text-sm">
                <span>
                  <Link href={`/app/deals/${r.deal_id}`} className="font-semibold text-ink-900 underline-offset-2 hover:underline">
                    {r.title}
                  </Link>
                  <span className="block text-xs text-ink-500">
                    {sideLabel(r.my_side)}, due {formatDate(r.due_on)}
                  </span>
                </span>
                <span className="text-right">
                  <span className="num block font-semibold">{formatPounds(r.amount_pounds)}</span>
                  <span className={r.outcome === "overdue" ? "text-xs text-rust-700" : daysUntil(r.due_on, today) <= 30 ? "text-xs text-amber-700" : "text-xs text-ink-500"}>
                    {whenLabel(r, today)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}

export function RepaymentTable({ rows, extensions = [] }: { rows: readonly RepaymentRow[]; extensions?: readonly LoanExtensionRow[] }) {
  const dates = new Map(rows.map((r) => [r.deal_id, dueDates(r.due_on, extensions.filter((x) => x.deal_id === r.deal_id))]));
  return (
    <div className="relative overflow-x-auto" role="region" aria-label="Every loan" tabIndex={0}>
      <table className="stack w-full text-sm">
        <caption className="sr-only">Every loan you are part of, soonest due first</caption>
        <thead>
          <tr className="border-b border-line text-left text-xs text-ink-500">
            <th scope="col" className="py-2 pr-4 font-medium">Loan</th>
            <th scope="col" className="py-2 pr-4 text-right font-medium">Amount</th>
            <th scope="col" className="py-2 pr-4 font-medium">Due</th>
            <th scope="col" className="py-2 pr-4 font-medium">Repayment</th>
            <th scope="col" className="py-2 font-medium">Next step to confirm</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.deal_id} className="border-b border-line/70 align-top last:border-b-0">
              <th scope="row" className="py-2.5 pr-4 text-left font-normal">
                <Link href={`/app/deals/${r.deal_id}`} className="font-semibold text-ink-900 underline-offset-2 hover:underline">
                  {r.title}
                </Link>
                <span className="block text-xs text-ink-500">
                  {sideLabel(r.my_side)}
                  {r.deal_status === "invited" ? ", waiting for the other side to join" : ""}
                  {r.terms_match === false ? ", the two of you recorded different terms" : ""}
                </span>
              </th>
              <td data-label="Amount" className="num py-2.5 pr-4 text-right">{formatPounds(r.amount_pounds)}</td>
              <td data-label="Due" className="py-2.5 pr-4 whitespace-nowrap text-ink-700">{formatDate(r.due_on)}
                {dates.get(r.deal_id)!.extended && <span className="block text-xs text-ink-500">Later date accepted: {formatDate(dates.get(r.deal_id)!.now)}</span>}
                {dates.get(r.deal_id)!.waiting && <span className="block text-xs text-amber-700">More time asked for</span>}
              </td>
              <td data-label="Repayment" className="py-2.5 pr-4">
                <div className="flex flex-wrap gap-1.5">
                  <TonePill tone={outcomeTone(r)}>{OUTCOME_LABELS[r.outcome]}</TonePill>
                  {r.delay_reported && <TonePill tone="amber">Delay reported</TonePill>}
                  {r.disputed && <TonePill tone="rust">Disputed</TonePill>}
                </div>
              </td>
              <td data-label="Next step" className="py-2.5 text-ink-700">{r.next_step_title ?? "Every step confirmed by both"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

