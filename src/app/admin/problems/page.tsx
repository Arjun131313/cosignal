import type { Metadata } from "next";
import { Suspense } from "react";
import type { SiteProblemKind } from "@/lib/database.types";
import { formatDate, formatDateTime } from "@/lib/format";
import { requireMember } from "@/lib/session";
import { Card, Notice, PageHeader, PageSkeleton, SectionTitle } from "@/components/ui";

export const metadata: Metadata = { title: "Site problems" };

const KIND: Record<SiteProblemKind, string> = { page: "Page did not load", action: "A button or form failed", link: "A download or link failed", job: "An automatic job failed" };
const JOB = "nightly clean-up";
/** It runs once a night, so two days without one means it has stopped. */
const LATE_MS = 48 * 3_600_000;

async function Content() {
  const { supabase } = await requireMember("/admin/problems");
  const [{ data: rows, error }, { data: jobs, error: jobError }] = await Promise.all([
    supabase.from("site_problems").select("*").order("last_at", { ascending: false }).limit(100),
    supabase.from("job_runs").select("*").eq("job", JOB),
  ]);
  if (error || jobError) return <Notice kind="warn">This could not be loaded.</Notice>;
  const worked = jobs[0]?.last_worked_at ?? null;
  const late = !worked || new Date().getTime() - Date.parse(worked) > LATE_MS;
  return (
    <div className="grid gap-5">
      <Card>
        <SectionTitle>Nightly clean-up</SectionTitle>
        {late ? (
          <Notice kind="warn">
            {worked ? `It last worked on ${formatDateTime(worked)}, so it may have stopped.` : "It has not run yet."} It finishes closed accounts and deletes old data of the kinds that are switched on.
          </Notice>
        ) : (
          <p className="text-sm">Last worked on {formatDateTime(worked)}.</p>
        )}
        {jobs[0]?.last_failed_at && <p className="mt-2 text-sm text-ink-600">Last failed on {formatDateTime(jobs[0].last_failed_at)}.</p>}
      </Card>
      <Card>
        <SectionTitle>Failures in the last 90 days</SectionTitle>
        <p className="mb-3 text-sm text-ink-600">
          We do not record who it happened to. The reference is what the person was shown, and finds the details in the hosting log. A failure of the database itself, or inside someone&rsquo;s browser, does not appear here.
        </p>
        {rows.length ? (
          <ul className="divide-y divide-line text-sm">
            {rows.map((r) => (
              <li key={`${r.day}-${r.route}-${r.reference}`} className="py-3">
                <p className="font-semibold">
                  {KIND[r.kind]}: <span className="break-all font-mono font-normal">{r.route}</span>
                </p>
                <p className="text-ink-600">
                  {r.times === 1 ? "Once" : `${r.times} times`} on {formatDate(r.day)}, last at {formatDateTime(r.last_at)}. Reference: {r.reference}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-500">None recorded.</p>
        )}
      </Card>
    </div>
  );
}

export default function SiteProblemsPage() {
  return (
    <>
      <PageHeader title="Site problems" sub="Pages and automatic jobs that failed. Check this until email alerts are set up." />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
