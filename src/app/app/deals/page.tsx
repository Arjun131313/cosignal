import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireMember } from "@/lib/session";
import { LoanInvites } from "@/components/loan-invites";
import { LoanList } from "@/components/loan-list";
import { Card, Notice, PageHeader, PageSkeleton, buttonClass } from "@/components/ui";

export const metadata: Metadata = { title: "Your loans" };

async function Content() {
  const { supabase, ctx } = await requireMember("/app/deals");
  const canRecord = ctx.roles.includes("operator") || ctx.roles.includes("investor");
  const { data: deals } = await supabase.from("my_deals").select("*").order("created_at", { ascending: false });
  const active = (deals ?? []).filter((d) => d.status === "active");
  // Milestone statuses for each active record, worked out by the database.
  const [{ data: stateRows }, { data: loans }, { data: extensions }] = await Promise.all([active.length ? supabase.rpc("my_milestone_states") : Promise.resolve({ data: [] }), supabase.rpc("my_repayments"), supabase.from("loan_extensions").select("*")]);

  return (
    <>
      <PageHeader
        title="Your loans"
        sub="Loans you have already agreed privately. A step counts only when both of you confirm it."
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
            <LoanList deals={deals} states={stateRows ?? []} loans={loans ?? []} extensions={extensions ?? []} />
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
