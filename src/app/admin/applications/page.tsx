import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import type { ApplicationQueueRow } from "@/lib/database.types";
import { formatDate } from "@/lib/format";
import { requireMember } from "@/lib/session";
import { needsStaff } from "@/lib/verification";
import { StatusPill } from "@/components/check-list";
import { Card, Notice, PageHeader, PageSkeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Applications" };

function List({ title, rows, me, empty }: { title: string; rows: ApplicationQueueRow[]; me: string; empty: string }) {
  return (
    <section>
      <h2 className="mb-3 font-semibold">{`${title} (${rows.length})`}</h2>
      {rows.length ? (
        <Card flush className="overflow-hidden">
          <ul className="divide-y divide-line" aria-label={title}>
            {rows.map((r) => (
              <li key={r.id} className="grid gap-x-6 gap-y-2 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                <div className="min-w-0">
                  <Link href={`/admin/applications/${r.id}`} className="font-semibold text-ink-900 underline-offset-4 hover:underline">
                    {r.member_name || "No name"}
                  </Link>
                  <p className="text-sm text-ink-600">
                    {`${r.role === "investor" ? "Investor" : "Operator"}, ${r.ref}, sent ${formatDate(r.submitted_at)}`}
                    {r.sandbox && ", test login"}
                  </p>
                  <p className="num text-sm text-ink-600">
                    {`${r.checks_passed} of ${r.checks_needed} checks passed. `}
                    {r.assigned_to ? (r.assigned_to === me ? "With you." : `With ${r.assigned_name || "a colleague"}.`) : "Nobody has taken it."}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {r.priority === "high" && <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-sm font-semibold text-amber-700">Priority</span>}
                  {r.renewal_at && <span className="rounded-full bg-ink-100 px-2.5 py-0.5 text-sm font-semibold text-ink-700">Renewal</span>}
                  <StatusPill status={r.status} />
                </div>
              </li>
            ))}
          </ul>
        </Card>
      ) : (
        <p className="text-sm text-ink-600">{empty}</p>
      )}
    </section>
  );
}

async function Content() {
  const { supabase, ctx } = await requireMember("/admin/applications");
  const { data, error } = await supabase.rpc("application_queue");
  if (error || !data) return <Notice kind="warn">Applications could not be loaded.</Notice>;
  const work = data.filter(needsStaff);
  const waiting = data.filter((r) => !needsStaff(r) && r.status === "evidence_requested");
  const rest = data.filter((r) => !work.includes(r) && !waiting.includes(r));
  return (
    <div className="grid gap-8">
      <Notice>Opening an application shows personal details, and is logged each time. Open one only to work on it.</Notice>
      <List title="To work on" rows={work} me={ctx.userId} empty="Nothing is waiting for us." />
      <List title="Waiting for the member" rows={waiting} me={ctx.userId} empty="Nobody has a question to answer." />
      <List title="Decided or withdrawn" rows={rest} me={ctx.userId} empty="Nothing yet." />
    </div>
  );
}

export default function ApplicationsPage() {
  return (
    <>
      <PageHeader title="Applications" sub="Investors and operators are checked and approved before they can discover anyone, or be discovered." />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
