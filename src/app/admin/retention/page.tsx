import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { RETENTION_KINDS, describePeriod } from "@/lib/retention";
import { requireMember } from "@/lib/session";
import { Card, Notice, PageHeader, PageSkeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Deleting old data" };

async function Content() {
  const { supabase } = await requireMember("/admin/retention");
  const { data } = await supabase.rpc("retention_preview");
  const anyOn = data?.some((r) => r.enabled);
  return (
    <div className="grid gap-5">
      {data ? (
        <>
          <Notice>
            {anyOn ? "Kinds marked On are deleted each night once they are past their period." : "Nothing is being deleted. Every period below is a draft and switched off until it is confirmed."} This page only shows the settings. They cannot be changed here.
          </Notice>
          <Card className="overflow-x-auto">
            <table className="stack w-full text-left text-sm">
              <caption className="sr-only">How long each kind of data is kept</caption>
              <thead className="text-ink-500">
                <tr>
                  {["What", "Kept for", "Status", "Past the period today"].map((h) => (
                    <th key={h} scope="col" className="py-2 pr-4 font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.map((r) => (
                  <tr key={r.kind}>
                    <th scope="row" className="py-3 pr-4 font-semibold text-ink-900">
                      {RETENTION_KINDS[r.kind].label}
                    </th>
                    <td data-label="Kept for" className="py-3 pr-4">
                      {describePeriod(r.keep_for)}
                      {r.keep_for && `, ${RETENTION_KINDS[r.kind].from}`}
                    </td>
                    <td data-label="Status" className="py-3 pr-4">{r.enabled ? "On" : "Off"}</td>
                    <td data-label="Past the period today" className="py-3 pr-4 tabular-nums">{r.due ?? "Not counted"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      ) : (
        <Notice kind="warn">The periods could not be loaded, so this page cannot say whether anything is being deleted.</Notice>
      )}
      <Link href="/admin" className="text-sm underline">
        Back to the staff console
      </Link>
    </div>
  );
}

export default function RetentionPage() {
  return (
    <>
      <PageHeader title="Deleting old data" sub="How long each kind of data is kept, and what would be deleted today." />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
