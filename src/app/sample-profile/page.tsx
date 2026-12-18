import type { Metadata } from "next";
import Link from "next/link";
import { Building2, MapPin } from "lucide-react";
import { EXAMPLE_AS_OF, EXAMPLE_LOANS, EXAMPLE_OPERATOR } from "@/lib/demo-data";
import { formatDate } from "@/lib/format";
import { PublicPage } from "@/components/site-chrome";
import { BasisBar, GapsNotice, LoanHistoryTable, MaturityCalendar, RecordFigures, RepaidChartCard } from "@/components/track-record";
import { Card, Notice, SectionTitle, buttonClass } from "@/components/ui";

export const metadata: Metadata = { title: "Sample operator track record" };

export default function SampleProfilePage() {
  const op = EXAMPLE_OPERATOR;
  return (
    <PublicPage>
      <div className="mx-auto max-w-6xl px-6 pb-16 pt-8">
        <Notice kind="info" title="Sample profile: fictional business, planned feature">
          This shows what an operator&rsquo;s shareable track record will look like. The business, projects, lenders and figures are made up. It is
          not an offer, and it does not show interest rates or invite anyone to lend.
        </Notice>

        <header className="mt-8 flex flex-col gap-6 border-b border-line pb-8 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm text-ink-500">Operator track record</p>
            <h1 className="mt-1 font-display text-[2.2rem] leading-tight text-ink-900 sm:text-[2.8rem]">{op.name}</h1>
            <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-ink-700">
              <span className="inline-flex items-center gap-1.5">
                <Building2 size={16} aria-hidden="true" className="text-ink-400" />
                {op.focus}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin size={16} aria-hidden="true" className="text-ink-400" />
                {op.region}
              </span>
            </p>
            <p className="mt-2 text-sm text-ink-500">
              Company number {op.companyNumber} (fictional). Member since {formatDate(op.memberSince)}. Figures as at {formatDate(EXAMPLE_AS_OF)}.
            </p>
          </div>
          <div className="w-full max-w-sm">
            <p className="mb-2 text-sm font-semibold text-ink-900">How we know about each loan</p>
            <BasisBar loans={EXAMPLE_LOANS} />
          </div>
        </header>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1.25fr_1fr] [&>*]:min-w-0">
          <Card>
            <SectionTitle>Repayment record</SectionTitle>
            <p className="mb-4 text-sm text-ink-700">
              The right-hand column leaves out anything only the operator entered. When the two columns differ, the difference rests on the
              operator&rsquo;s word alone.
            </p>
            <RecordFigures loans={EXAMPLE_LOANS} />
          </Card>
          <div className="grid content-start gap-6">
            <GapsNotice loans={EXAMPLE_LOANS} projectsBeforeJoining={op.projectsBeforeJoining} />
            <RepaidChartCard loans={EXAMPLE_LOANS} />
          </div>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.25fr] [&>*]:min-w-0">
          <MaturityCalendar loans={EXAMPLE_LOANS} />
          <Card>
            <SectionTitle>What the labels mean</SectionTitle>
            <dl className="grid gap-3 text-sm">
              <div>
                <dt className="font-semibold text-ink-900">Self-reported</dt>
                <dd className="text-ink-700">The operator entered it. The lender has not confirmed it, so treat it as a claim.</dd>
              </div>
              <div>
                <dt className="font-semibold text-ink-900">Confirmed by both</dt>
                <dd className="text-ink-700">The operator and the lender each confirmed it here. Two people agreeing is strong, but not proof.</dd>
              </div>
              <div>
                <dt className="font-semibold text-ink-900">Confirmed and document checked</dt>
                <dd className="text-ink-700">
                  Planned: as above, and our staff would check a supporting document, such as a bank statement line, with the date of the check
                  shown. It is not an audit, a credit check or a guarantee.
                </dd>
              </div>
            </dl>
          </Card>
        </div>

        <Card className="mt-6">
          <SectionTitle>Every recorded loan</SectionTitle>
          <LoanHistoryTable loans={EXAMPLE_LOANS} />
          <p className="mt-4 text-xs text-ink-500">
            Lenders are never named or labelled on a shared profile, and locations are shown by region only. Delays, defaults and disputes stay on the record for good: an operator cannot hide or delete
            them.
          </p>
        </Card>

        <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-xl text-ink-700">Operators will be able to share a link like this with people they choose. A good track record does not mean future loans will be repaid: anyone lending can lose some or all of their money.</p>
          <div className="flex flex-wrap gap-3">
            <Link href="/demo" className={buttonClass("secondary")}>
              Try the demo
            </Link>
            <Link href="/for-operators" className={buttonClass("primary")}>
              How it works for operators
            </Link>
          </div>
        </div>
      </div>
    </PublicPage>
  );
}
