import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CalendarPlus, FileText } from "lucide-react";
import { formatPounds } from "@/lib/format";
import { summarise } from "@/lib/repayments";
import { requireMember } from "@/lib/session";
import { RECORD_ONLY_NOTE } from "@/components/deal-ui";
import { RepaymentCalendar, RepaymentTable } from "@/components/repayment-ui";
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
  const [{ data }, { data: extensions }] = await Promise.all([supabase.rpc("my_repayments"), supabase.from("loan_extensions").select("*")]);
  const rows = data ?? [];
  const today = new Date().toISOString().slice(0, 10);
  const s = summarise(rows, today);
  const loans = (n: number) => `${n} ${n === 1 ? "loan" : "loans"}`;

  return (
    <>
      <PageHeader
        title="Repayments"
        sub="Every loan you are part of, with the due date from the terms you recorded. A loan counts as repaid only once you and the other side both confirm it."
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
            Go to loan records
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
          <div className="grid gap-6 xl:grid-cols-[1fr_1.9fr] [&>*]:min-w-0">
            <Card>
              <SectionTitle>Maturity calendar</SectionTitle>
              <RepaymentCalendar rows={rows} today={today} />
              {s.openLoans > 0 && (
                <p className="mt-4 text-xs text-ink-500">
                  The file adds loan names and due dates to your calendar, with a reminder 14 days before each. If your calendar syncs online, they will be stored there too.
                </p>
              )}
            </Card>
            <Card>
              <SectionTitle>Every loan</SectionTitle>
              <RepaymentTable rows={rows} extensions={extensions ?? []} />
            </Card>
          </div>
          <Notice>{RECORD_ONLY_NOTE}</Notice>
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
