import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { formatDate, formatDateTime } from "@/lib/format";
import { isUuid } from "@/lib/ids";
import { EVENT_LABELS, PARTY_LABELS, describeTerms } from "@/lib/milestones";
import { requireMember } from "@/lib/session";
import { StatusPill } from "@/components/deal-ui";
import { Card, Notice, PageHeader, PageSkeleton, SectionTitle } from "@/components/ui";

export const metadata: Metadata = { title: "Loan record (staff)" };

async function Content({ params }: { params: PageProps<"/admin/loans/[id]">["params"] }) {
  const { id } = await params;
  const { supabase } = await requireMember(`/admin/loans/${encodeURIComponent(id)}`);
  if (!isUuid(id)) notFound();
  const { data: loan, error } = await supabase.rpc("staff_loan", { p_deal_id: id });
  if (error?.code === "P0002") notFound();
  if (error || !loan) return <Notice kind="warn">This loan record could not be loaded.</Notice>;
  const step = new Map(loan.milestones.map((m) => [m.id, m.title]));
  return (
    <>
      <PageHeader
        title={loan.title}
        sub={
          <>
            Operator:{" "}
            <Link href={`/admin/members/${loan.operator.id}`} className="underline">
              {loan.operator.name || "No name"}
            </Link>
            . Investor:{" "}
            <Link href={`/admin/members/${loan.investor.id}`} className="underline">
              {loan.investor.name || "No name"}
            </Link>
            . Joined by both on {formatDate(loan.accepted_at)}.
          </>
        }
      />
      <div className="grid gap-5">
        <Notice>You can read this record to help with a dispute. Nobody can change or delete its history, and private messages are not shown. Opening this page has been logged.</Notice>
        {loan.under_review && <Notice kind="warn">This loan has a track record review open.</Notice>}
        <Card>
          <SectionTitle>Terms each side recorded</SectionTitle>
          <ul className="grid gap-2 text-sm">
            {loan.terms.map((t, i) => (
              <li key={i}>
                <span className="font-semibold">{PARTY_LABELS[t.party]}</span>, {formatDateTime(t.created_at)}: {describeTerms(t)}, starting {formatDate(t.start_on)}
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <SectionTitle>Steps</SectionTitle>
          <ol className="divide-y divide-line text-sm">
            {loan.milestones.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-4 py-2">
                <span>
                  {m.pos}. {m.title}
                </span>
                <StatusPill status={m.status} />
              </li>
            ))}
          </ol>
        </Card>
        <Card>
          <SectionTitle>History</SectionTitle>
          {loan.events.length ? (
            <ol className="grid gap-3 text-sm" aria-label="History">
              {loan.events.map((e) => (
                <li key={e.id} className="border-l border-ink-200 pl-4">
                  <p>
                    {PARTY_LABELS[e.party]} {EVENT_LABELS[e.kind]}: {step.get(e.milestone_id)}
                  </p>
                  {e.note && <p className="whitespace-pre-line break-words text-ink-700">“{e.note}”</p>}
                  <p className="text-xs text-ink-500">{formatDateTime(e.created_at)}</p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-ink-500">Nothing recorded yet.</p>
          )}
        </Card>
        {loan.updates.length > 0 && (
          <Card>
            <SectionTitle>Progress updates from the operator</SectionTitle>
            <ol className="grid gap-3 text-sm">
              {loan.updates.map((u, i) => (
                <li key={i}>
                  <p className="font-semibold">
                    {u.percent_done}% complete{u.delay_months ? `, ${u.delay_months === 1 ? "1 month" : `${u.delay_months} months`} late` : ""} <span className="font-normal text-ink-500">{formatDateTime(u.created_at)}</span>
                  </p>
                  <p className="whitespace-pre-line break-words text-ink-700">{u.body || "Wording removed after a report."}</p>
                </li>
              ))}
            </ol>
          </Card>
        )}
      </div>
    </>
  );
}

export default function StaffLoanPage(props: PageProps<"/admin/loans/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content params={props.params} />
    </Suspense>
  );
}
