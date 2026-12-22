import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { formatDateTime } from "@/lib/format";
import { requireMember } from "@/lib/session";
import { Card, Notice, PageHeader, PageSkeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Disputed loans" };

async function Content() {
  const { supabase } = await requireMember("/admin/loans");
  const { data, error } = await supabase.rpc("staff_disputed_loans");
  if (error) return <Notice kind="warn">Disputed loans could not be loaded.</Notice>;
  if (!data.length) return <Card className="text-center text-sm text-ink-700">No loan has a disputed step right now.</Card>;
  return (
    <Card>
      <ul className="divide-y divide-line">
        {data.map((d) => (
          <li key={d.deal_id} className="py-3 text-sm first:pt-0 last:pb-0">
            <Link href={`/admin/loans/${d.deal_id}`} className="font-semibold underline underline-offset-4">
              {d.title}
            </Link>
            <p className="text-ink-700">
              {d.operator_name || "Operator"} and {d.investor_name || "investor"}. {d.steps === 1 ? "1 step disputed" : `${d.steps} steps disputed`}, last on {formatDateTime(d.last_disputed_at)}.
              {d.help_open && <span className="font-semibold text-amber-700"> Someone has asked us for help.</span>}
            </p>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export default function DisputedLoansPage() {
  return (
    <>
      <PageHeader title="Disputed loans" sub="Loans where the two sides disagree about a step now. Opening one is logged." />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
