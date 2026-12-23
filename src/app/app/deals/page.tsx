import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight } from "lucide-react";
import type { MilestoneStatus } from "@/lib/database.types";
import { formatDate, formatPounds } from "@/lib/format";
import { OUTCOME_LABELS } from "@/lib/demo-data";
import { PARTY_LABELS, otherParty, progress, statesByDeal } from "@/lib/milestones";
import { daysUntil } from "@/lib/repayments";
import { dueDates } from "@/lib/repayment-plan";
import { requireMember } from "@/lib/session";
import { LoanInvites } from "@/components/loan-invites";
import { outcomeTone } from "@/components/repayment-ui";
import { TonePill } from "@/components/deal-ui";
import { Card, Notice, PageHeader, PageSkeleton, buttonClass } from "@/components/ui";

export const metadata: Metadata = { title: "Loan records" };

async function Content() {
  const { supabase, ctx } = await requireMember("/app/deals");
  const canRecord = ctx.roles.includes("operator") || ctx.roles.includes("investor");
  const { data: deals } = await supabase.from("my_deals").select("*").order("created_at", { ascending: false });
  const active = (deals ?? []).filter((d) => d.status === "active");
  // Milestone statuses for each active record, worked out by the database.
  const [{ data: stateRows }, { data: loans }, { data: extensions }] = await Promise.all([active.length ? supabase.rpc("my_milestone_states") : Promise.resolve({ data: [] }), supabase.rpc("my_repayments"), supabase.from("loan_extensions").select("*")]);
  const loanById = new Map((loans ?? []).map((l) => [l.deal_id, l]));
  const today = new Date().toISOString().slice(0, 10);
  const progressById = new Map([...statesByDeal(active, stateRows ?? [])].map(([id, rows]) => [id, progress(rows.map((m) => m.status as MilestoneStatus))]));

  return (
    <>
      <PageHeader
        title="Loan records"
        sub="Record a loan you have already agreed privately, then tick off each step together. A step counts only when both of you confirm it."
        actions={
          canRecord ? (
            <>
              <Link href="/app/deals/join" className={buttonClass("secondary")}>
                Join with a code
              </Link>
              <Link href="/app/deals/new" className={buttonClass("primary")}>
                Record a loan
              </Link>
            </>
          ) : undefined
        }
      />
      <LoanInvites />
      <div className="grid gap-4">
        {!canRecord && <Notice kind="warn">Loan records are for investors and operators. Add one of those roles from <Link className="underline" href="/app/onboarding">your roles</Link>.</Notice>}
        {deals?.length ? (
          <Card flush className="overflow-hidden">
            <ul className="divide-y divide-line" aria-label="Your loan records">
              {deals.map((d) => {
                const p = progressById.get(d.id);
                const loan = loanById.get(d.id);
                const due = loan && dueDates(loan.due_on, (extensions ?? []).filter((x) => x.deal_id === d.id));
                const days = loan?.outcome === "overdue" ? -daysUntil(loan.due_on, today) : 0;
                return (
                  <li key={d.id} className="relative grid gap-x-6 gap-y-3 px-5 py-4 transition-colors hover:bg-paper sm:px-6 md:grid-cols-[minmax(0,1fr)_7rem_8.5rem_1rem] md:items-center">
                    <div className="min-w-0">
                      <Link href={`/app/deals/${d.id}`} className="font-semibold text-ink-900 after:absolute after:inset-0">
                        {d.title}
                      </Link>
                      <p className="mt-0.5 text-sm text-ink-600">
                        {d.counterparty_name ? `${d.counterparty_name} is the ${PARTY_LABELS[otherParty(d.my_side)].toLowerCase()}` : `You are the ${PARTY_LABELS[d.my_side].toLowerCase()}`}. Started {formatDate(d.created_at)}.
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2 empty:hidden">
                        {d.status === "invited" && <TonePill tone="amber">Waiting for the other party</TonePill>}
                        {d.status === "withdrawn" && <TonePill tone="neutral">Withdrawn</TonePill>}
                        {loan && loan.outcome !== "outstanding" && <TonePill tone={outcomeTone(loan)}>{OUTCOME_LABELS[loan.outcome]}</TonePill>}
                        {p && <TonePill tone={p.complete === p.total ? "signal" : "neutral"}>{`${p.complete} of ${p.total} steps confirmed by both`}</TonePill>}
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
                          {days > 0 && <dd className="text-xs text-rust-700">{`${days} ${days === 1 ? "day" : "days"} overdue`}</dd>}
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
          </Card>
        ) : (
          <div className="rounded-[var(--radius-card)] border border-dashed border-ink-200 bg-white px-6 py-12 text-center">
            <p className="font-semibold">No loan records yet</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-ink-500">Record a loan you have already agreed, or join one with the code the other party sent you.</p>
          </div>
        )}
      </div>
    </>
  );
}

export default function DealsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content />
    </Suspense>
  );
}
