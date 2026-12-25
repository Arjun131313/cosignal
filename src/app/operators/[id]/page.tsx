import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { businessStatement } from "@/lib/business";
import { companyFact } from "@/lib/company-proof";
import { formatDate, formatMonth, humaniseStatus } from "@/lib/format";
import { requireMember } from "@/lib/session";
import { MembersOnly } from "@/components/members-only";
import { PastProjects } from "@/components/past-projects";
import { ReviewText } from "@/components/review-text";
import { Card, PageHeader, PageSkeleton, ScopedBadge, SectionTitle } from "@/components/ui";
import { reportPastProjectAction } from "./actions";

export const metadata: Metadata = { title: "Operator profile" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

async function Content({ params, searchParams }: PageProps<"/operators/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const { supabase, ctx } = await requireMember(`/operators/${encodeURIComponent(id)}`);
  if (!UUID.test(id)) notFound();
  // One row per operator company (company columns are null when none is checked yet).
  const [{ data: rows }, { data: facts }, { data: reviews }, { data: projects }] = await Promise.all([
    supabase.from("operator_public_profiles").select("*").eq("id", id),
    supabase.rpc("operator_company_facts", { p_operator_id: id }),
    supabase.rpc("operator_reviews", { p_operator_id: id }),
    supabase.rpc("operator_past_projects", { p_operator_id: id }),
  ]);
  const op = rows?.[0];
  // The same screen whether the operator exists or not.
  if (!op)
    return (
      <>
        <PageHeader title="Operator profile" />
        <MembersOnly supabase={supabase} />
      </>
    );
  const statement = businessStatement(op);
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
          <SectionTitle>Business</SectionTitle>
          {companies.length || statement || facts?.length ? (
            <div className="grid gap-3">
              {statement && <ScopedBadge ok={false} {...statement} />}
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
                  limit="Not an audit of the business, a credit check or a recommendation. Public records can be out of date."
                />
              ))}
              {facts?.map((f) => <ScopedBadge key={`${f.company_number}-${f.linked}`} {...companyFact(f)} />)}
            </div>
          ) : (
            <p className="text-sm text-ink-500">No company has been checked yet.</p>
          )}
        </Card>
        {Boolean(projects?.length) && <PastProjects projects={projects!} own={id === ctx.userId} report={{ action: reportPastProjectAction, operatorId: id, done: first(sp.reported), failed: first(sp.reportError) }} />}
        {Boolean(reviews?.length) && (
          <Card>
            <SectionTitle>Reviews from investors</SectionTitle>
            <p className="mb-4 text-sm text-ink-700">Each comes from a loan that both sides confirmed as repaid. It is one investor&apos;s opinion. We have not checked it, and past loans do not show how a new one will go.</p>
            <ul className="grid gap-4" aria-label="Reviews">
              {reviews!.map((r) => (
                <li key={r.id}>
                  <ReviewText writtenBy="investor" scores={r.scores} afterOpening={r.written_after_opening} rating={r.rating} body={r.body} removed={r.wording_removed} when={formatMonth(r.written_at)} reply={r.reply} replyRemoved={r.reply_removed} replyFrom="The operator" />
                </li>
              ))}
            </ul>
          </Card>
        )}
        <p className="text-xs text-ink-500">Operators can share a link to their loan track record with you. Get independent advice before lending.</p>
      </div>
    </>
  );
}

export default function OperatorPage(props: PageProps<"/operators/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content {...props} />
    </Suspense>
  );
}
