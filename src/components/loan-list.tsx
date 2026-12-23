import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { LoanExtensionRow, MilestoneStateRow, MilestoneStatus, MyDealRow, RepaymentRow } from "@/lib/database.types";
import { OUTCOME_LABELS } from "@/lib/demo-data";
import { formatDate, formatPounds } from "@/lib/format";
import { PARTY_LABELS, otherParty, progress, statesByDeal } from "@/lib/milestones";
import { dueDates } from "@/lib/repayment-plan";
import { daysUntil } from "@/lib/repayments";
import { TonePill } from "./deal-ui";
import { outcomeTone } from "./repayment-ui";

/** One line for each loan: who it is with, how much, when it is due and anything that has gone wrong. */
export function LoanList({ deals, states, loans, extensions }: { deals: readonly MyDealRow[]; states: readonly MilestoneStateRow[]; loans: readonly RepaymentRow[]; extensions: readonly LoanExtensionRow[] }) {
  const today = new Date().toISOString().slice(0, 10);
  const loanById = new Map(loans.map((l) => [l.deal_id, l]));
  const active = deals.filter((d) => d.status === "active");
  const progressById = new Map([...statesByDeal(active, states)].map(([id, rows]) => [id, progress(rows.map((m) => m.status as MilestoneStatus))]));
  return (
    <ul className="divide-y divide-line" aria-label="Your loan records">
      {deals.map((d) => {
        const p = progressById.get(d.id);
        const loan = loanById.get(d.id);
        const due = loan && dueDates(loan.due_on, extensions.filter((x) => x.deal_id === d.id));
        const open = loan?.outcome === "outstanding" || loan?.outcome === "overdue";
        const days = loan && open ? daysUntil(loan.due_on, today) : null;
        return (
          <li key={d.id} className="relative grid gap-x-6 gap-y-3 px-5 py-4 transition-colors hover:bg-paper sm:px-6 md:grid-cols-[minmax(0,1fr)_7rem_9.5rem_1rem] md:items-center">
            <div className="min-w-0">
              <Link href={`/app/deals/${d.id}`} className="font-semibold text-ink-900 after:absolute after:inset-0">
                {d.title}
              </Link>
              <p className="mt-0.5 text-sm text-ink-600">
                {d.counterparty_name ? `With ${d.counterparty_name}` : `You are the ${PARTY_LABELS[d.my_side].toLowerCase()}`}
                {p ? `. ${p.complete} of ${p.total} steps confirmed by both` : ""}
              </p>
              <div className="mt-2 flex flex-wrap gap-2 empty:hidden">
                {d.status === "invited" && <TonePill tone="amber">Waiting for the {PARTY_LABELS[otherParty(d.my_side)].toLowerCase()} to join</TonePill>}
                {d.status === "withdrawn" && <TonePill tone="neutral">Withdrawn</TonePill>}
                {loan && loan.outcome !== "outstanding" && <TonePill tone={outcomeTone(loan)}>{OUTCOME_LABELS[loan.outcome]}</TonePill>}
                {p?.disputed ? <TonePill tone="rust">{`${p.disputed} disputed`}</TonePill> : null}
                {p?.delayed ? <TonePill tone="amber">{`${p.delayed} delayed`}</TonePill> : null}
              </div>
            </div>
            {loan && (
              <dl className="flex gap-8 text-sm md:contents">
                <div>
                  <dt className="text-xs text-ink-500">Amount</dt>
                  <dd className="num font-semibold text-ink-900">{formatPounds(loan.amount_pounds)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-500">Due</dt>
                  <dd className="num font-semibold text-ink-900">{formatDate(loan.due_on)}</dd>
                  {days !== null && <dd className={days < 0 ? "text-xs text-rust-700" : "text-xs text-ink-600"}>{days < 0 ? `${-days} ${days === -1 ? "day" : "days"} overdue` : days === 0 ? "Today" : `In ${days} ${days === 1 ? "day" : "days"}`}</dd>}
                  {due?.extended && <dd className="text-xs text-ink-600">Later date accepted: {formatDate(due.now)}</dd>}
                  {loan.terms_match === false && <dd className="text-xs text-rust-700">Your two records differ</dd>}
                </div>
              </dl>
            )}
            <ChevronRight size={16} aria-hidden="true" className="text-ink-400 max-md:hidden md:col-start-4" />
          </li>
        );
      })}
    </ul>
  );
}
