import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BRAND } from "@/lib/brand";
import { formatDate } from "@/lib/format";
import { requireMember } from "@/lib/session";
import { sharedFromOwn } from "@/lib/track-record";
import { SHARED_RECORD_NOTE, SharedRecord } from "@/components/shared-record";
import { Notice, PageSkeleton, buttonClass } from "@/components/ui";
import { PrintButton } from "@/app/app/reports/print-button";

export const metadata: Metadata = { title: "Track record to print" };

const month = (d: string) => `${d.slice(0, 7)}-01`;
const rounded = (n: number) => Math.max(5000, Math.round(n / 5000) * 5000);

async function Content() {
  const { supabase, ctx } = await requireMember("/app/track-record/print");
  if (!ctx.roles.includes("operator")) return <Notice kind="warn">Track records are for operators.</Notice>;
  const [op, facts, rows, past] = await Promise.all([
    supabase.from("operator_public_profiles").select("*").eq("id", ctx.userId).order("company_checked_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.rpc("operator_company_facts", { p_operator_id: ctx.userId }),
    supabase.rpc("my_track_record"),
    supabase.rpc("my_past_loans"),
  ]);
  if (op.error || facts.error || rows.error || past.error) return <Notice kind="warn">Your track record could not be loaded. Please try again.</Notice>;
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center gap-3 print:hidden">
        <PrintButton />
        <Link href="/app/track-record" className={buttonClass("ghost")}>
          Back to your track record
        </Link>
        <p className="w-full text-sm text-ink-700">This shows rounded amounts and months, and no investors, loan names or interest rates. Once you hand over a copy, you cannot take it back or update it. To save it, choose &ldquo;Save as PDF&rdquo; where you would choose a printer.</p>
      </div>
      <Notice title={`Printed from ${BRAND} on ${formatDate(new Date().toISOString())}`}>
        {SHARED_RECORD_NOTE} A printed or saved copy can be out of date or changed. To check it, ask the operator for a link to the live record. You may need an account to open it.
      </Notice>
      <SharedRecord
        op={op.data}
        facts={facts.data ?? []}
        rows={sharedFromOwn(rows.data ?? [])}
        past={(past.data ?? [])
          .filter((l) => l.my_side === "operator")
          // The lender answers before seeing what the operator said, here as well.
          .map((l) => ({ amount_pounds: rounded(Number(l.amount_pounds)), start_month: month(l.start_on), due_month: month(l.due_on), state: l.state, result: l.their_outcome ? l.result : null }))}
      />
    </>
  );
}

export default function PrintTrackRecordPage() {
  return (
    <Suspense fallback={<PageSkeleton label="Loading your track record" />}>
      <Content />
    </Suspense>
  );
}
