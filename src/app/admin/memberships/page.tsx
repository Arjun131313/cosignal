import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { formatDate } from "@/lib/format";
import { STATES, planName, pounds } from "@/lib/membership";
import { requireMember } from "@/lib/session";
import { Card, Notice, PageHeader, PageSkeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Memberships" };

async function Content() {
  const { supabase } = await requireMember("/admin/memberships");
  const { data, error } = await supabase.rpc("membership_list");
  if (error) return <Notice kind="warn">Memberships could not be loaded.</Notice>;
  return (
    <div className="grid gap-5">
      <Notice>
        Payments are changed with the payment company, never here. A membership is not a check: do not take it into account when you decide an application, a report or a dispute. No payment company is connected yet.
      </Notice>
      {data.length ? (
        <Card>
          <table className="stack w-full text-sm">
            <thead>
              <tr className="text-left">
                {["Operator", "Plan", "Price", "Status", "Next date", "Reference"].map((h) => (
                  <th key={h} scope="col">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((m) => (
                <tr key={m.ref} className="border-t border-line">
                  <td data-label="Operator" className="py-2">
                    <Link href={`/admin/members/${m.user_id}`} className="underline underline-offset-4">
                      {m.member_name || "No name"}
                    </Link>
                  </td>
                  <td data-label="Plan">{planName(m.plan)}</td>
                  <td data-label="Price">{pounds(m.monthly_pence)}</td>
                  <td data-label="Status">
                    {STATES[m.state]}
                    {m.cancel_on && m.state !== "ended" && ", cancelled"}
                    {m.tell_provider && ". Payment company still to be told"}
                  </td>
                  <td data-label="Next date">{[m.ended_at, m.cancel_on, m.paid_until, m.trial_ends_at].filter(Boolean).slice(0, 1).map((d) => formatDate(d!))[0] ?? "None"}</td>
                  <td data-label="Reference">{m.ref}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      ) : (
        <Card>
          <p className="text-ink-700">Nobody has a membership.</p>
        </Card>
      )}
    </div>
  );
}

export default function MembershipsPage() {
  return (
    <>
      <PageHeader title="Memberships" />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
