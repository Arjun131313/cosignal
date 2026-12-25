import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CalendarPlus, FileText } from "lucide-react";
import { formatDate, formatPounds } from "@/lib/format";
import { dueTogether } from "@/lib/portfolio";
import { ROUTES, STEP_LABELS, dueDates, planNow, planOpen } from "@/lib/repayment-plan";
import { daysUntil, summarise } from "@/lib/repayments";
import { requireMember } from "@/lib/session";
import { RECORD_ONLY_NOTE } from "@/components/deal-ui";
import { RepaymentTable } from "@/components/repayment-ui";
import { KpiStrip } from "@/components/market/dashboard";
import { Card, Notice, PageHeader, PageSkeleton, SectionTitle, buttonClass } from "@/components/ui";

export const metadata: Metadata = { title: "Repayments" };

function Tile({ label, value, sub, tone }: { label: string; value: string; sub: string; tone?: "rust" | "amber" }) {
  return (
    <div className="bg-white p-4 sm:p-5">
      <p className="text-[0.8125rem] text-ink-600">{label}</p>
      <p className={tone === "rust" ? "num mt-1.5 font-display text-[1.55rem] leading-tight sm:text-[1.75rem] text-rust-700" : tone === "amber" ? "num mt-1.5 font-display text-[1.55rem] leading-tight sm:text-[1.75rem] text-amber-700" : "num mt-1.5 font-display text-[1.55rem] leading-tight sm:text-[1.75rem] text-ink-900"}>
        {value}
      </p>
      <p className="mt-1 text-xs text-ink-600">{sub}</p>
    </div>
  );
}

async function Content() {
  const { supabase, ctx } = await requireMember("/app/repayments");
  if (!ctx.roles.includes("operator") && !ctx.roles.includes("investor")) {
    return (
      <>
        <PageHeader title="Repayments" />
        <Notice kind="warn">
          Repayments are for investors and operators. Add one of those roles from <Link className="underline" href="/app/onboarding">your roles</Link>.
        </Notice>
      </>
    );
  }
  const [{ data }, { data: extensions }, { data: plans }] = await Promise.all([
    supabase.rpc("my_repayments"),
    supabase.from("loan_extensions").select("*"),
    supabase.from("repayment_plan_events").select("*").order("id"),
  ]);
  const rows = data ?? [];
  const today = new Date().toISOString().slice(0, 10);
  const s = summarise(rows, today);
  const open = rows
    .filter((r) => r.deal_status === "active" && (r.outcome === "outstanding" || r.outcome === "overdue"))
    .map((r) => ({ ...r, dueNow: dueDates(r.due_on, (extensions ?? []).filter((x) => x.deal_id === r.deal_id)).now ?? r.due_on }));
  // Only what is still to do. A ticked step stays in the loan's own history.
  const prepare = open
    .filter((r) => r.my_side === "operator" && planOpen(r.dueNow, today))
    .map((r) => {
      const plan = planNow((plans ?? []).filter((x) => x.deal_id === r.deal_id));
      return { ...r, plan, left: plan ? plan.steps.filter((x) => !x.doneAt).map((x) => STEP_LABELS[x.step]) : ["Write how you will repay it"] };
    })
    .sort((a, b) => a.dueNow.localeCompare(b.dueNow));
  const together = (["operator", "investor"] as const).flatMap((side) => {
    const group = dueTogether(open.filter((r) => r.my_side === side && r.outcome === "outstanding").map((r) => ({ id: r.deal_id, pounds: r.amount_pounds, due: r.dueNow })));
    return group ? [{ side, ...group }] : [];
  });
  const loans = (n: number) => `${n} ${n === 1 ? "loan" : "loans"}`;

  return (
    <>
      <PageHeader
        title="Repayment dates"
        sub="When each loan is due. It counts as repaid only once you both confirm it."
        actions={
          <>
            <Link href="/app/reports" className={buttonClass("secondary")}>
              <FileText size={16} aria-hidden="true" /> Monthly report
            </Link>
            {s.openLoans > 0 && (
              <a href="/app/repayments/calendar.ics" download className={buttonClass("primary")}>
                <CalendarPlus size={16} aria-hidden="true" /> Add due dates to your calendar
              </a>
            )}
          </>
        }
      />
      {rows.length === 0 ? (
        <Card className="border-dashed text-center">
          <p className="font-semibold text-ink-900">No loans recorded yet</p>
          <p className="mt-1 text-sm text-ink-700">Record a loan you have agreed, or join one with a code, and its due date appears here.</p>
          <Link href="/app/deals" className={buttonClass("primary", "md", "mt-4")}>
            Go to your loans
          </Link>
          <p className="mt-4 text-xs text-ink-500">{RECORD_ONLY_NOTE}</p>
        </Card>
      ) : (
        <div className="grid gap-6">
          <KpiStrip label="Overview">
            <Tile label="Open loans" value={formatPounds(s.openPounds)} sub={loans(s.openLoans)} />
            <Tile label="Due in the next 90 days" value={formatPounds(s.dueWithin90DaysPounds)} sub={loans(s.dueWithin90Days)} tone={s.dueWithin90Days ? "amber" : undefined} />
            <Tile label="Past due, repayment not confirmed" value={formatPounds(s.overduePounds)} sub={loans(s.overdue)} tone={s.overdue ? "rust" : undefined} />
            <Tile label="Repaid, confirmed by both" value={String(s.repaid)} sub={s.awaitingOtherSide ? `${loans(s.awaitingOtherSide)} waiting for the other side to join` : loans(s.repaid)} />
          </KpiStrip>
          {together.map((g) => (
            <Notice key={g.side} title={`${loans(g.ids.length)} you ${g.side === "operator" ? "owe" : "made"} fall due close together`}>
              Loans of {formatPounds(g.pounds)} in total, before any interest, are due between {formatDate(g.from)} and {formatDate(g.to)}. {g.side === "operator" ? "Check your plan covers all of them, not each on its own." : "This is only your own dates added up."}
            </Notice>
          ))}
          {prepare.length > 0 && (
            <Card>
              <SectionTitle>Getting ready to repay</SectionTitle>
              <ul className="divide-y divide-line text-sm" aria-label="Getting ready to repay">
                {prepare.map((r) => (
                  <li key={r.deal_id} className="grid gap-1 py-4 first:pt-0 last:pb-0 sm:grid-cols-[1fr_auto] sm:gap-6">
                    <div>
                      <p className="font-semibold text-ink-900">{r.title}</p>
                      <p className="mt-0.5 text-ink-700">
                        {formatPounds(r.amount_pounds)}, {r.dueNow !== r.due_on ? `first due ${formatDate(r.due_on)}. With the later date the lender accepted, it ` : ""}{r.dueNow < today ? `was due ${formatDate(r.dueNow)}` : `${r.dueNow !== r.due_on ? "is due" : "due"} ${formatDate(r.dueNow)}, in ${daysUntil(r.dueNow, today)} days`}
                        {r.plan ? `. ${ROUTES[r.plan.route].label}, ${r.plan.done} of ${r.plan.steps.length} steps ticked` : ""}
                      </p>
                      <p className="mt-1 text-ink-700">{r.left.length ? `Still to do: ${r.left.join(", ")}.` : "Every step in your plan is ticked. Confirm the repayment once it has been made."}</p>
                    </div>
                    <Link href={`/app/deals/${r.deal_id}#repayment`} className={buttonClass("secondary", "sm", "self-start justify-self-start")}>
                      Open the plan<span className="sr-only"> for {r.title}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-sm text-ink-600">The lender sees each step as you tick it. You both get an alert here 90, 60, 30, 14 and 7 days before the date, and when it has passed.</p>
            </Card>
          )}
            <Card>
              <SectionTitle>Every loan</SectionTitle>
              <RepaymentTable rows={rows} extensions={extensions ?? []} />
            </Card>
          {s.openLoans > 0 && (
            <p className="text-sm text-ink-600">
              The calendar file holds loan names and due dates, with a reminder 14 days before each. If your calendar syncs online, they will be stored there too.
            </p>
          )}
          <p className="text-xs text-ink-600">{RECORD_ONLY_NOTE}</p>
        </div>
      )}
    </>
  );
}

export default function RepaymentsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content />
    </Suspense>
  );
}
