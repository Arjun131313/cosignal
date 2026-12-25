import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { formatDate, formatDateTime, formatPounds } from "@/lib/format";
import { OUTCOME_LABELS } from "@/lib/demo-data";
import { monthKey, parseMonth, reportSections, shiftMonth } from "@/lib/repayments";
import { requireMember } from "@/lib/session";
import { monthLabel } from "@/lib/track-record";
import { RECORD_ONLY_NOTE, TonePill } from "@/components/deal-ui";
import { outcomeTone, sideLabel } from "@/components/repayment-ui";
import { Card, Notice, PageHeader, PageSkeleton, buttonClass } from "@/components/ui";
import { PrintButton } from "@/components/print-button";

export const metadata: Metadata = { title: "Monthly report" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function Content({ searchParams }: { searchParams: PageProps<"/app/reports">["searchParams"] }) {
  const { supabase, ctx } = await requireMember("/app/reports");
  const sp = await searchParams;
  const thisMonth = monthKey(new Date().toISOString());
  const month = parseMonth(typeof sp.month === "string" ? sp.month : undefined, thisMonth);
  const loan = typeof sp.loan === "string" && UUID.test(sp.loan) ? sp.loan : null;

  if (!ctx.roles.includes("operator") && !ctx.roles.includes("investor")) {
    return (
      <>
        <PageHeader title="Monthly report" />
        <Notice kind="warn">Reports are for investors and operators.</Notice>
      </>
    );
  }

  const [{ data: events }, { data: loans }] = await Promise.all([
    supabase.rpc("my_monthly_report", { p_month: `${month}-01` }),
    supabase.rpc("my_repayments"),
  ]);
  const active = (loans ?? []).filter((l) => l.deal_status === "active" && (!loan || l.deal_id === loan));
  const sections = reportSections((events ?? []).filter((e) => !loan || e.deal_id === loan));
  const byDeal = new Map(sections.map((s) => [s.dealId, s]));
  const chosen = loan ? active[0] : null;
  const href = (m: string, l: string | null = loan) => `/app/reports?month=${m}${l ? `&loan=${l}` : ""}`;
  const isOperator = (loans ?? []).some((l) => l.my_side === "operator");

  return (
    <>
      <PageHeader
        title={`Monthly report, ${monthLabel(`${month}-01`)}`}
        sub={
          chosen
            ? `For one loan: ${chosen.title}. Only what you and the other side recorded this month.`
            : "What was recorded on your loans this month, drawn only from what you and the other side entered."
        }
        actions={loan || !isOperator ? <PrintButton /> : undefined}
      />
      <nav aria-label="Choose a month" className="mb-6 flex flex-wrap items-center gap-3 print:hidden">
        <Link href={href(shiftMonth(month, -1))} className={buttonClass("secondary", "sm")}>
          Previous month
        </Link>
        {month < thisMonth && (
          <Link href={href(shiftMonth(month, 1))} className={buttonClass("secondary", "sm")}>
            Next month
          </Link>
        )}
        {loan && (
          <Link href={href(month, null)} className="text-sm font-semibold text-ink-900 underline underline-offset-2">
            Show all my loans
          </Link>
        )}
      </nav>

      {!loan && isOperator && (
        <Notice>
          To print or send a report to an investor, choose &ldquo;Report for this loan only&rdquo; under their loan, so they never see your other
          investors&rsquo; loans. To send every investor an update for last month at once, use{" "}
          <Link href="/app/monthly-updates" className="font-semibold underline">
            Monthly updates
          </Link>
          .
        </Notice>
      )}

      {active.length === 0 ? (
        <Card className="mt-4 border-dashed text-center">
          <p className="font-semibold text-ink-900">{loan ? "That loan is not one of yours" : "No active loans"}</p>
          <p className="mt-1 text-sm text-ink-700">Reports cover loans both sides have joined.</p>
        </Card>
      ) : (
        <ol className="mt-4 grid gap-4">
          {active.map((l) => {
            const s = byDeal.get(l.deal_id);
            return (
              <li key={l.deal_id}>
                <Card className="break-inside-avoid">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="text-lg font-semibold text-ink-900">{l.title}</h2>
                    <TonePill tone={outcomeTone(l)}>{OUTCOME_LABELS[l.outcome]}</TonePill>
                  </div>
                  <p className="mt-1 text-sm text-ink-500">
                    {sideLabel(l.my_side)} {formatPounds(l.amount_pounds)}, due {formatDate(l.due_on)}. Next step to confirm:{" "}
                    {l.next_step_title ?? "none, every step is confirmed by both"}.
                  </p>
                  {s ? (
                    <ul className="mt-3 divide-y divide-line border-t border-line text-sm">
                      {s.lines.map((line, i) => (
                        <li key={i} className="grid gap-0.5 py-2 sm:grid-cols-[11rem_1fr] sm:gap-4">
                          <span className="text-ink-500">{formatDateTime(line.when)}</span>
                          <span className="text-ink-900">
                            {line.text}
                            {line.note && <span className="block text-ink-700">&ldquo;{line.note}&rdquo;</span>}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-3 border-t border-line pt-3 text-sm text-ink-700">Nothing was recorded on this loan in {monthLabel(`${month}-01`)}.</p>
                  )}
                  {!loan && (
                    <p className="mt-3 text-sm print:hidden">
                      <Link href={href(month, l.deal_id)} className="font-semibold text-ink-900 underline underline-offset-2">
                        Report for this loan only
                      </Link>
                    </p>
                  )}
                </Card>
              </li>
            );
          })}
        </ol>
      )}
      <p className="mt-6 text-xs text-ink-500">{RECORD_ONLY_NOTE} Private messages are never included in reports.</p>
    </>
  );
}

export default function ReportsPage(props: PageProps<"/app/reports">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content searchParams={props.searchParams} />
    </Suspense>
  );
}
