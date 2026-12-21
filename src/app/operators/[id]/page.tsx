import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { formatDate, humaniseStatus } from "@/lib/format";
import { requireMember } from "@/lib/session";
import { Card, PageHeader, PageSkeleton, ScopedBadge, SectionTitle } from "@/components/ui";

export const metadata: Metadata = { title: "Operator profile" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function Content({ params }: { params: PageProps<"/operators/[id]">["params"] }) {
  const { id } = await params;
  const { supabase } = await requireMember(`/operators/${encodeURIComponent(id)}`);
  if (!UUID.test(id)) notFound();
  // One row per operator company (company columns are null when none is checked yet).
  const { data: rows } = await supabase.from("operator_public_profiles").select("*").eq("id", id);
  const op = rows?.[0];
  if (!op) notFound();
  const companies = (rows ?? []).filter((r) => r.company_number);

  return (
    <>
      <PageHeader title={op.full_name ?? "Operator"} sub={op.location ?? undefined} />
      <div className="grid gap-4">
        {op.bio && (
          <Card>
            <SectionTitle>About</SectionTitle>
            <p className="whitespace-pre-line text-ink-700">{op.bio}</p>
          </Card>
        )}
        <Card>
          <SectionTitle>{companies.length > 1 ? "Companies" : "Company"}</SectionTitle>
          {companies.length ? (
            <div className="grid gap-3">
              {companies.map((c) => (
                <ScopedBadge
                  key={c.company_number}
                  ok={c.company_source !== "companies_house" ? "warn" : c.company_status === "active" ? true : "warn"}
                  title={`Company record for ${c.company_name} (${c.company_number})`}
                  detail={
                    <>
                      Status {humaniseStatus(c.company_status)}. Insolvency history: {c.has_insolvency_history ? "recorded" : "none recorded"}. Accounts:{" "}
                      {c.accounts_overdue ? "overdue" : "not overdue"}. Read from {c.company_source === "companies_house" ? "Companies House" : "fictional test data"}{c.company_checked_at ? ` on ${formatDate(c.company_checked_at)}` : ""}.
                    </>
                  }
                  limit="Does not show that this person runs or owns the company. Not an audit of the business, a credit check or a recommendation. Public records can be out of date."
                />
              ))}
            </div>
          ) : (
            <p className="text-sm text-ink-500">No company has been checked yet.</p>
          )}
        </Card>
        <p className="text-xs text-ink-500">Track records of loans and milestones arrive in the next stage. Get independent advice before lending.</p>
      </div>
    </>
  );
}

export default function OperatorPage(props: PageProps<"/operators/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content params={props.params} />
    </Suspense>
  );
}
