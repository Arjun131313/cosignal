import { businessStatement } from "@/lib/business";
import { companyFact } from "@/lib/company-proof";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Building2, MapPin } from "lucide-react";
import { formatDate } from "@/lib/format";
import { requireMember } from "@/lib/session";
import { isShareToken, loansFromShared, recordGaps, sharedTotals } from "@/lib/track-record";
import { PastLoansCard } from "@/components/past-loans";
import { BasisBar, GapsNotice, LoanHistoryTable, RecordFigures, RepaidChartCard } from "@/components/track-record";
import { Card, Notice, PageSkeleton, ScopedBadge, SectionTitle } from "@/components/ui";

export const metadata: Metadata = { title: "Shared track record", robots: { index: false, follow: false } };

function NotFound() {
  return (
    <Notice kind="warn" title="This link does not work">
      It may have been typed wrongly, or the operator may have turned it off. Ask them for a new link.
    </Notice>
  );
}

async function Content({ params }: { params: PageProps<"/app/shared/[token]">["params"] }) {
  const { token } = await params;
  const { supabase } = await requireMember(`/app/shared/${encodeURIComponent(token)}`);
  if (!isShareToken(token)) return <NotFound />;
  const { data: rows, error } = await supabase.rpc("track_record_for_share", { p_token: token });
  if (error || !rows) return <NotFound />;
  const { data: past } = await supabase.rpc("past_loans_for_share", { p_token: token });
  const operatorId = rows[0]?.operator_id ?? past?.[0]?.operator_id;
  const [{ data: op }, { data: facts }] = operatorId
    ? await Promise.all([supabase.from("operator_public_profiles").select("*").eq("id", operatorId).maybeSingle(), supabase.rpc("operator_company_facts", { p_operator_id: operatorId })])
    : [{ data: null }, { data: null }];
  const statement = op && businessStatement(op);
  const loans = loansFromShared(rows);
  const totals = sharedTotals(rows);

  return (
    <>
      <Notice title="Shared with you by the operator">
        The main figures come only from loan records on this site. Any past loans the operator listed afterwards are shown separately. We never hold or move money, and this is not an offer or a recommendation. A good track record does
        not mean future loans will be repaid: anyone lending can lose some or all of their money. Get independent advice.
      </Notice>
      <header className="mt-8 border-b border-line pb-6">
        <p className="text-sm text-ink-500">Operator track record</p>
        <h1 className="mt-1 font-display text-[2rem] leading-tight text-ink-900 sm:text-[2.44rem]">{(statement ? op?.full_name : (op?.company_name ?? op?.full_name)) ?? "Operator"}</h1>
        <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-ink-700">
          {op?.full_name && op.company_name && !statement && (
            <span className="inline-flex items-center gap-1.5">
              <Building2 size={16} aria-hidden="true" className="text-ink-400" />
              {op.full_name}
            </span>
          )}
          {op?.location && (
            <span className="inline-flex items-center gap-1.5">
              <MapPin size={16} aria-hidden="true" className="text-ink-400" />
              {op.location}
            </span>
          )}
        </p>
        {statement && (
          <p className="mt-1 text-sm text-ink-600">
            {statement.title}. {statement.detail} {statement.limit}
          </p>
        )}
        {op?.company_number && (
          <p className="mt-1 text-sm text-ink-500">
            {statement ? "Also linked: company number" : "Company number"} {op.company_number}
            {op.company_checked_at ? `, details read from ${op.company_source === "companies_house" ? "Companies House" : "fictional test data"} on ${formatDate(op.company_checked_at)}. This does not show how the company is doing financially. It is not a credit check` : ""}.
          </p>
        )}
        {Boolean(facts?.length) && (
          <div className="mt-4 grid gap-3">
            {facts!.map((f) => (
              <ScopedBadge key={`${f.company_number}-${f.linked}`} {...companyFact(f)} />
            ))}
          </div>
        )}
      </header>
      {loans.length === 0 ? (
        <p className="mt-8 text-ink-700">This operator has no loan records yet.</p>
      ) : (
        <div className="mt-8 grid gap-6">
          <Card>
            <SectionTitle>How we know about each loan</SectionTitle>
            <BasisBar loans={loans} />
          </Card>
          <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr] [&>*]:min-w-0">
            <Card>
              <SectionTitle>Repayment record</SectionTitle>
              <RecordFigures loans={loans} repeatLenders={totals.repeatLenders} />
            </Card>
            <div className="grid content-start gap-6">
              <GapsNotice loans={loans} gaps={recordGaps(rows, totals.termsDiffer)} />
              <RepaidChartCard loans={loans} />
            </div>
          </div>
          <Card>
            <SectionTitle>Every recorded loan</SectionTitle>
            <LoanHistoryTable loans={loans} monthOnly />
            <p className="mt-4 text-xs text-ink-500">Amounts are rounded to the nearest £5,000 (never below £5,000) and dates to the month. Investors and interest rates are never shown.</p>
          </Card>
        </div>
      )}
      {past && past.length > 0 && (
        <div className="mt-6">
          <PastLoansCard monthOnly loans={past.map((l) => ({ amount: Number(l.amount_pounds), start: l.start_month, due: l.due_month, state: l.state, result: l.result }))} />
        </div>
      )}
    </>
  );
}

export default function SharedTrackRecordPage({ params }: PageProps<"/app/shared/[token]">) {
  return (
    <Suspense fallback={<PageSkeleton label="Loading track record" />}>
      <Content params={params} />
    </Suspense>
  );
}
