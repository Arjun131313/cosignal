import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { formatDate } from "@/lib/format";
import { requireMember } from "@/lib/session";
import { loansFromOwnRecord, recordGaps } from "@/lib/track-record";
import { PastLoansCard } from "@/components/past-loans";
import { BasisBar, GapsNotice, LoanHistoryTable, RecordFigures } from "@/components/track-record";
import { Card, Notice, PageHeader, PageSkeleton, SectionTitle, buttonClass } from "@/components/ui";
import { CreateShareForm, RevokeShareButton } from "./forms";

export const metadata: Metadata = { title: "Your track record" };

async function Content() {
  const { supabase, ctx } = await requireMember("/app/track-record");
  if (!ctx.roles.includes("operator")) {
    return (
      <>
        <PageHeader title="Track record" />
        <Notice kind="warn">Track records are for operators. If someone shared one with you, open the link they sent.</Notice>
      </>
    );
  }
  const [{ data: rows }, { data: shares }, { data: views }, { data: pastRows }, { data: visitors }] = await Promise.all([
    supabase.rpc("my_track_record"),
    supabase.from("track_record_shares").select("id, operator_id, label, for_visitors, created_at, revoked_at").order("created_at", { ascending: false }),
    supabase.rpc("my_track_record_share_views"),
    supabase.rpc("my_past_loans"),
    supabase.rpc("visitor_links_open"),
  ]);
  const loans = loansFromOwnRecord(rows ?? []);
  const viewsById = new Map((views ?? []).map((v) => [v.share_id, v]));
  const past = (pastRows ?? []).filter((l) => l.my_side === "operator");

  return (
    <>
      <PageHeader
        title="Your track record"
        sub="Once listings are open, investors we have approved will see it on your profile, with rounded amounts and no lenders or loan names. You can also share it by link. Recorded delays and disputes stay on it for good. Past loans you typed in are kept apart."
        actions={
          loans.length || past.length ? (
            <>
              <Link href="/app/track-record/print" className={buttonClass("secondary")}>
                Print or save as PDF
              </Link>
              <a href="#share" className={buttonClass("primary")}>
                Share it
              </a>
            </>
          ) : undefined
        }
      />
      {loans.length === 0 ? (
        <Card className="border-dashed text-center">
          <p className="font-semibold text-ink-900">No loans recorded yet</p>
          <p className="mt-1 text-sm text-ink-700">Record a loan and invite the investor. Your track record builds as you both confirm each step.</p>
          <Link href="/app/deals/new" className={buttonClass("primary", "md", "mt-4")}>
            Record a loan
          </Link>
        </Card>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[1.5fr_1fr] [&>*]:min-w-0">
          <Card>
            <SectionTitle>Repayment record</SectionTitle>
            <RecordFigures loans={loans} />
          </Card>
          <div className="grid gap-6">
            <GapsNotice loans={loans} gaps={recordGaps(rows ?? [])} />
            <Card>
              <SectionTitle>Who confirmed each loan</SectionTitle>
              <BasisBar loans={loans} />
              <p className="mt-4 text-sm text-ink-600">A loan is confirmed by both only when the investor has joined, recorded the same terms, and you have both confirmed the funds were transferred.</p>
            </Card>
          </div>
        </div>
      )}
      <div className="mt-6 grid gap-6">
          {loans.length > 0 && (
            <Card>
              <details className="fold">
                <summary>{`See every recorded loan (${loans.length})`}</summary>
                <div className="mt-4">
                  <LoanHistoryTable loans={loans} />
                </div>
              </details>
            </Card>
          )}
          {past.length > 0 ? (
          <PastLoansCard
            loans={past.map((l) => ({ amount: Number(l.amount_pounds), start: l.start_on, due: l.due_on, state: l.state, result: l.result }))}
            aside={
              <Link href="/app/past-loans" className="text-sm font-semibold underline">
                Add or manage
              </Link>
            }
          />
        ) : (
          <Card>
            <SectionTitle>Loans that ended before you joined</SectionTitle>
            <p className="max-w-2xl text-sm text-ink-700">Add them, good and bad, and ask each lender to say what happened. They show in their own section, apart from your loan records.</p>
            <Link href="/app/past-loans/new" className={buttonClass("secondary", "md", "mt-4")}>
              Add past loans
            </Link>
          </Card>
        )}
        </div>
      <section id="share" aria-labelledby="share-title" className="mt-6 scroll-mt-24" >
        <Card>
          <h2 id="share-title" className="text-lg font-semibold text-ink-900">
            Share your track record
          </h2>
          <p className="mb-4 mt-1 max-w-2xl text-sm text-ink-700">
            Make a separate link for each person or group, so you can turn one off without affecting the others. {visitors ? "People need an account to open a link, unless you tick the box." : "For now, only signed-in members can open a link. You can also print or save a copy."} They see amounts rounded to the nearest £5,000, months instead of exact dates, and no loan names, investors or interest rates. A good record does not promise future repayment, and sharing it is not an offer to borrow.
          </p>
          <CreateShareForm visitors={visitors === true} />
          {shares && shares.length > 0 && (
            <div className="relative mt-6 overflow-x-auto" role="region" aria-label="Your links" tabIndex={0}>
              <table className="w-full stack text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-xs text-ink-500">
                    <th scope="col" className="py-2 pr-4 font-medium">Link for</th>
                    <th scope="col" className="py-2 pr-4 font-medium">Made</th>
                    <th scope="col" className="py-2 pr-4 font-medium">Opened</th>
                    <th scope="col" className="py-2 font-medium">
                      <span className="sr-only">Action</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {shares.map((s) => {
                    const v = viewsById.get(s.id);
                    return (
                      <tr key={s.id} className="border-b border-line/70 last:border-b-0">
                        <th scope="row" className="py-2.5 pr-4 text-left font-semibold text-ink-900">
                          {s.label}
                          {s.for_visitors && <span className="block text-xs font-normal text-ink-500">Opens without an account</span>}
                        </th>
                        <td data-label="Made" className="py-2.5 pr-4 text-ink-700">{formatDate(s.created_at)}</td>
                        <td data-label="Opened" className="py-2.5 pr-4 text-ink-700">
                          {s.for_visitors ? "By members: " : ""}
                          {v && Number(v.views) > 0 ? `${v.views} ${Number(v.views) === 1 ? "time" : "times"}` : "Not yet"}
                        </td>
                        <td data-label="Action" className="py-2.5 text-right">
                          {s.revoked_at ? <span className="text-xs text-ink-500">Turned off {formatDate(s.revoked_at)}</span> : <RevokeShareButton shareId={s.id} label={s.label} />}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </section>
    </>
  );
}

export default function TrackRecordPage() {
  return (
    <Suspense fallback={<PageSkeleton label="Loading your track record" />}>
      <Content />
    </Suspense>
  );
}
