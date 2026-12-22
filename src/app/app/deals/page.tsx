import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import type { MilestoneStatus } from "@/lib/database.types";
import { formatDate } from "@/lib/format";
import { PARTY_LABELS, progress, statesByDeal } from "@/lib/milestones";
import { requireMember } from "@/lib/session";
import { LoanInvites } from "@/components/loan-invites";
import { RECORD_ONLY_NOTE, TonePill } from "@/components/deal-ui";
import { Card, Notice, PageHeader, PageSkeleton, buttonClass } from "@/components/ui";

export const metadata: Metadata = { title: "Loan records" };

async function Content() {
  const { supabase, ctx } = await requireMember("/app/deals");
  const canRecord = ctx.roles.includes("operator") || ctx.roles.includes("investor");
  const { data: deals } = await supabase.from("my_deals").select("*").order("created_at", { ascending: false });
  const active = (deals ?? []).filter((d) => d.status === "active");
  // Milestone statuses for each active record, worked out by the database.
  const { data: stateRows } = active.length ? await supabase.rpc("my_milestone_states") : { data: [] };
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
        <Notice>{RECORD_ONLY_NOTE}</Notice>
        {!canRecord && <Notice kind="warn">Loan records are for investors and operators. Add one of those roles from <Link className="underline" href="/app/onboarding">your roles</Link>.</Notice>}
        {deals?.length ? (
          <ul className="grid gap-3" aria-label="Your loan records">
            {deals.map((d) => {
              const p = progressById.get(d.id);
              return (
                <li key={d.id}>
                  <Card className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <Link href={`/app/deals/${d.id}`} className="text-lg font-semibold text-ink-900 underline-offset-4 hover:underline">
                        {d.title}
                      </Link>
                      <p className="mt-0.5 text-sm text-ink-500">
                        You are the {PARTY_LABELS[d.my_side].toLowerCase()}
                        {d.counterparty_name ? `, with ${d.counterparty_name}` : ""}. Started {formatDate(d.created_at)}.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {d.status === "invited" && <TonePill tone="amber">Waiting for the other party</TonePill>}
                      {d.status === "withdrawn" && <TonePill tone="neutral">Withdrawn</TonePill>}
                      {p && <TonePill tone={p.complete === p.total ? "signal" : "neutral"}>{`${p.complete} of ${p.total} steps confirmed by both`}</TonePill>}
                      {p?.disputed ? <TonePill tone="rust">{`${p.disputed} disputed`}</TonePill> : null}
                      {p?.delayed ? <TonePill tone="amber">{`${p.delayed} delayed`}</TonePill> : null}
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>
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
