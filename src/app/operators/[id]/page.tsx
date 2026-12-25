import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { businessStatement } from "@/lib/business";
import { companyFact } from "@/lib/company-proof";
import { formatDate, formatMonth, formatPounds, humaniseStatus } from "@/lib/format";
import { isUuid } from "@/lib/ids";
import { firstPicture } from "@/lib/showcase";
import type { ServerSupabase } from "@/lib/supabase/server";
import { requireMember } from "@/lib/session";
import { SaveButton } from "@/components/found-projects";
import { MembersOnly } from "@/components/members-only";
import { PastProjects } from "@/components/past-projects";
import { Picture } from "@/components/picture";
import { ReportForm } from "@/components/report-form";
import { ReviewText } from "@/components/review-text";
import { RecordBody, SHARED_RECORD_NOTE } from "@/components/shared-record";
import { Card, Notice, PageHeader, PageSkeleton, ScopedBadge, SectionTitle } from "@/components/ui";
import { reportOperatorAction } from "@/app/app/pictures/actions";
import { reportPastProjectAction } from "./actions";

export const metadata: Metadata = { title: "Operator profile" };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** The same screen whether the operator exists or not. */
function Closed({ supabase }: { supabase: ServerSupabase }) {
  return (
    <>
      <PageHeader title="Operator profile" />
      <MembersOnly supabase={supabase} />
    </>
  );
}

async function Content({ params, searchParams }: PageProps<"/operators/[id]">) {
  const [{ id: asked }, sp] = await Promise.all([params, searchParams]);
  const { supabase, ctx } = await requireMember(`/operators/${encodeURIComponent(asked)}`);
  // A short address is looked up for this reader only: one they may not open looks the same as one nobody has.
  const id = isUuid(asked) ? asked : (await supabase.rpc("operator_at", { p_address: asked })).data;
  if (!id) return <Closed supabase={supabase} />;
  // One row per operator company (company columns are null when none is checked yet).
  const [{ data: rows }, { data: facts }, { data: reviews }, { data: projects }, { data: found }, { data: live }, { data: pictures }, { data: loans, error: noLoans }, { data: pastLoans, error: noPastLoans }] = await Promise.all([
    supabase.from("operator_public_profiles").select("*").eq("id", id),
    supabase.rpc("operator_company_facts", { p_operator_id: id }),
    supabase.rpc("operator_reviews", { p_operator_id: id }),
    supabase.rpc("operator_past_projects", { p_operator_id: id }),
    // Both empty unless this member is an approved investor who may discover the operator.
    supabase.rpc("search_operators", { p_ids: [id] }),
    supabase.rpc("live_listings"),
    supabase.rpc("operator_pictures_for", { p_operator_ids: [id], p_listing_ids: [] }),
    // Empty for anybody who may not discover the operator, and shown only to those who may.
    supabase.rpc("operator_loan_record", { p_operator_id: id }),
    supabase.rpc("operator_past_loans", { p_operator_id: id }),
    supabase.rpc("count_use", { p_name: "operator_opened" }),
  ]);
  const op = rows?.[0];
  if (!op) return <Closed supabase={supabase} />;
  const open = (live ?? []).filter((l) => l.operator_id === id);
  const statement = businessStatement(op);
  const companies = (rows ?? []).filter((r) => r.company_number);

  const [cover, portrait, logo] = (["cover", "portrait", "logo"] as const).map((kind) => firstPicture(pictures, { operator: id, kind }));
  const mayDiscover = Boolean(found?.[0]) || id === ctx.userId;
  const parts = [
    ["about", "About", op.bio],
    ["business", "Business", true],
    ["record", "Loan record", mayDiscover],
    ["open", "Open projects", open.length],
    ["past", "Past projects", projects?.length],
    ["reviews", "Reviews", reviews?.length],
  ].filter((p) => p[2]) as [string, string, unknown][];

  return (
    <>
      {cover && <Picture picture={cover} alt={`Cover photo: ${cover.caption}`} className="mb-5 aspect-[2/1] w-full rounded-[var(--radius-card)] sm:aspect-[4/1]" />}
      {(portrait || logo) && (
        <div className="mb-4 flex items-end gap-4">
          {portrait && <Picture picture={portrait} alt={`Portrait: ${portrait.caption}`} className="h-24 w-24 rounded-full sm:h-28 sm:w-28" />}
          {logo && <Picture picture={logo} alt={`Logo: ${logo.caption}`} className="h-16 w-auto max-w-40 rounded-lg !bg-white !object-contain" />}
        </div>
      )}
      <PageHeader title={op.full_name ?? "Operator"} trail={found?.[0] && [{ href: "/app/discover/operators", label: "Operators" }]} sub={op.location ?? undefined} actions={found?.[0] && <SaveButton kind="operator" id={id} savedId={found[0].saved_id} name={op.full_name ?? "Operator"} />} />
      {parts.length > 2 && (
        <nav aria-label="On this page" className="mb-5 border-b border-line">
          <ul className="flex flex-wrap gap-x-6 text-sm font-semibold">
            {parts.map(([to, label]) => (
              <li key={to}>
                <a href={`#${to}`} className="inline-flex min-h-10 items-center text-ink-700 underline-offset-4 hover:underline">
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <div className="grid gap-4">
        {op.bio && (
          <Card id="about">
            <SectionTitle>About</SectionTitle>
            <p className="whitespace-pre-line text-ink-700">{op.bio}</p>
          </Card>
        )}
        <Card id="business">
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
        {mayDiscover && (
          <section id="record" aria-labelledby="record-title" className="scroll-mt-24 py-4">
            <h2 id="record-title" className="font-display text-xl text-ink-900">
              Loan record
            </h2>
            {noLoans || noPastLoans ? (
              <Notice kind="warn">The loan record could not be loaded, so do not read this as an empty one. Please try again.</Notice>
            ) : (
              <>
                <p className="mb-4 mt-1 max-w-3xl text-sm text-ink-700">{SHARED_RECORD_NOTE}</p>
                <RecordBody rows={loans ?? []} past={pastLoans ?? []} />
              </>
            )}
          </section>
        )}
        {open.length > 0 && (
          <Card id="open">
            <SectionTitle aside={<span className="text-xs text-ink-500">Self-reported</span>}>Open projects</SectionTitle>
            <ul className="divide-y divide-line">
              {open.map((l) => (
                <li key={l.id} className="py-3 first:pt-0 last:pb-0">
                  <Link href={`/app/discover/${l.id}`} className="break-words font-semibold underline-offset-4 hover:underline">
                    {l.title}
                  </Link>
                  <p className="text-sm text-ink-600">{`${l.town}, seeking ${formatPounds(l.funding_sought)} over ${l.duration_months} months`}</p>
                </li>
              ))}
            </ul>
          </Card>
        )}
        {Boolean(projects?.length) && <div id="past" className="grid scroll-mt-24 gap-4"><PastProjects projects={projects!} own={id === ctx.userId} report={{ action: reportPastProjectAction, operatorId: id, done: first(sp.reported), failed: first(sp.reportError) }} /></div>}
        {Boolean(reviews?.length) && (
          <Card id="reviews">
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
        <p className="text-xs text-ink-500">Get independent advice before lending.{portrait || logo || cover ? " The operator added the pictures here. We have not checked who or what they show." : ""}</p>
        {id !== ctx.userId && (
          <div id="report">
            <ReportForm action={reportOperatorAction} hidden={{ operatorId: id }} what="this profile" done={sp.profile === "reported"} failed={sp.profile === "failed"} />
          </div>
        )}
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
