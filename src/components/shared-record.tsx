import { Building2, MapPin } from "lucide-react";
import { businessStatement } from "@/lib/business";
import { companyFact } from "@/lib/company-proof";
import type { OperatorCompanyFactRow, OperatorPublicProfileRow, SharedPastLoanRow, SharedTrackRecordRow } from "@/lib/database.types";
import { formatDate } from "@/lib/format";
import { loansFromShared, recordGaps, sharedTotals } from "@/lib/track-record";
import { PastLoansCard } from "@/components/past-loans";
import { BasisBar, GapsNotice, LoanHistoryTable, RecordFigures, RepaidChartCard } from "@/components/track-record";
import { Card, ScopedBadge, SectionTitle } from "@/components/ui";

export type RecordOperator = Pick<
  OperatorPublicProfileRow,
  "full_name" | "location" | "company_name" | "company_number" | "company_source" | "company_checked_at" | "business_type" | "trading_name" | "trading_since" | "business_saved_at"
>;

export const SHARED_RECORD_NOTE =
  "The main figures come from loan records typed in by the operator. “Confirmed by both” means the investor joined the record, recorded the same terms, and both sides confirmed the funds were transferred. “Self-reported” means it does not count as confirmed by the investor. We have not checked bank records or loan documents, and this is not a credit check or an audit. Any past loans the operator listed afterwards are shown separately. We never hold or move money, and this is not an offer or a recommendation. A good track record does not mean future loans will be repaid: anyone lending can lose some or all of their money. Get independent advice.";

/** An operator's record as other people see it: rounded amounts, months, no investors, loan names or interest rates. */
export function SharedRecord({ op, facts, rows, past }: { op: RecordOperator | null; facts: OperatorCompanyFactRow[]; rows: SharedTrackRecordRow[]; past: PastRow[] }) {
  const statement = op && businessStatement(op);
  return (
    <div className="[print-color-adjust:exact]">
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
        {facts.length > 0 && (
          <div className="mt-4 grid gap-3">
            {facts.map((f) => (
              <ScopedBadge key={`${f.company_number}-${f.linked}`} {...companyFact(f)} />
            ))}
          </div>
        )}
      </header>
      <div className="mt-8">
        <RecordBody rows={rows} past={past} />
      </div>
    </div>
  );
}

type PastRow = Omit<SharedPastLoanRow, "operator_id">;

/** The figures, the gaps and every loan. The same for a link and for the profile, so neither says less than the other. */
export function RecordBody({ rows, past }: { rows: SharedTrackRecordRow[]; past: PastRow[] }) {
  const loans = loansFromShared(rows);
  const totals = sharedTotals(rows);
  return (
    <>
      {loans.length === 0 ? (
        <p className="text-ink-700">No loans recorded yet. That does not mean there have been no loans, or no problems.</p>
      ) : (
        <div className="grid gap-6">
          <Card>
            <SectionTitle>Who confirmed each loan</SectionTitle>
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
      {past.length > 0 && (
        <div className="mt-6">
          <PastLoansCard monthOnly loans={past.map((l) => ({ amount: Number(l.amount_pounds), start: l.start_month, due: l.due_month, state: l.state, result: l.result }))} />
        </div>
      )}
    </>
  );
}
