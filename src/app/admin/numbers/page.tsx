import type { Metadata } from "next";
import { Suspense } from "react";
import { NUMBER_PARTS, numberText } from "@/lib/numbers";
import { requireMember } from "@/lib/session";
import { Card, Notice, PageHeader, PageSkeleton, SectionTitle } from "@/components/ui";

export const metadata: Metadata = { title: "Numbers" };

async function Content() {
  const { supabase } = await requireMember("/admin/numbers");
  const { data, error } = await supabase.rpc("staff_numbers");
  if (error) return <Notice kind="warn">The numbers could not be loaded.</Notice>;
  return (
    <div className="grid max-w-4xl gap-5">
      <Notice>Totals only. Test logins are left out, except from visits, early access requests and founding places. Nothing here names a member, or shows an amount of money lent, a message or a document. Visits are counted only once the site is public and counting is switched on.</Notice>
      {NUMBER_PARTS.map((p) => (
        <Card key={p.title}>
          <SectionTitle>{p.title}</SectionTitle>
          <p className="mb-3 text-sm text-ink-600">{p.note}</p>
          <dl className="divide-y divide-line border-t border-line text-sm">
            {p.rows.map(([name, words, unit]) => (
              <div key={name} className="grid gap-x-6 gap-y-0.5 py-2.5 sm:grid-cols-2">
                <dt className="text-ink-700">{words}</dt>
                <dd className="num font-semibold text-ink-900">{numberText(data, name, unit)}</dd>
              </div>
            ))}
          </dl>
        </Card>
      ))}
    </div>
  );
}

export default function NumbersPage() {
  return (
    <>
      <PageHeader title="Numbers" sub="The last 30 days, unless a line says now or since the start." />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
