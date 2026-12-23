import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FileText } from "lucide-react";
import { formatDate, formatPounds } from "@/lib/format";
import { byOperator, formatPence, taxYear, taxYearLabel, yearSummary } from "@/lib/lending";
import { summarise } from "@/lib/repayments";
import { requireMember } from "@/lib/session";
import { ActionForm } from "@/components/action-form";
import { TonePill } from "@/components/deal-ui";
import { Kpi, KpiStrip } from "@/components/market/dashboard";
import { RepaymentCalendar, RepaymentTable } from "@/components/repayment-ui";
import { Button, Card, Field, Notice, PageHeader, PageSkeleton, SectionTitle, buttonClass } from "@/components/ui";
import { addReceiptAction, nameOperatorAction, removeReceiptAction } from "./actions";
import { loadLending } from "./data";

export const metadata: Metadata = { title: "My lending" };

async function Content() {
  const { supabase, ctx } = await requireMember("/app/lending");
  const header = <PageHeader title="My lending" sub="Every loan you have made and recorded here, whether or not the operator has joined." />;
  if (!ctx.roles.includes("investor")) {
    return (
      <>
        {header}
        <Notice kind="warn">
          This page is for investors. Add that role from <Link className="underline" href="/app/onboarding">your roles</Link>.
        </Notice>
      </>
    );
  }
  const { failed, rows, deals, typed, receipts, extensions, about } = await loadLending(supabase);
  if (failed) {
    return (
      <>
        {header}
        <Notice kind="warn">Your lending could not be loaded. Please try again.</Notice>
      </>
    );
  }
  if (!rows.length && !receipts.length) {
    return (
      <>
        {header}
        <Card className="border-dashed text-center">
          <p className="font-semibold text-ink-900">No loans yet</p>
          <p className="mt-1 text-sm text-ink-700">Record a loan you have already made. The operator does not have to join for you to keep track of it here.</p>
          <Link href="/app/deals/new" className={buttonClass("primary", "md", "mt-4")}>
            Record a loan
          </Link>
        </Card>
      </>
    );
  }
  const today = new Date().toISOString().slice(0, 10);
  // Loans nobody has joined count here too: this is the investor's own view.
  const mine = rows.map((r) => ({ ...r, deal_status: "active" as const }));
  const s = summarise(mine, today);
  const count = (n: number) => `${n} ${n === 1 ? "loan" : "loans"}`;
  const groups = byOperator(rows, deals, typed);
  const year = taxYear(today);
  const received = yearSummary(receipts, year, about);
  const receivedAll = received.capital + received.interest;
  const waiting = rows.filter((r) => r.deal_status === "invited").length;

  return (
    <>
      <PageHeader
        title="My lending"
        sub="Every loan you have made and recorded here, whether or not the operator has joined."
        actions={
          <Link href="/app/lending/summary" className={buttonClass("secondary")}>
            <FileText size={16} aria-hidden="true" /> Yearly summary
          </Link>
        }
      />
      <div className="grid gap-6 [&>*]:min-w-0">
        <KpiStrip label="Overview">
          <Kpi label="Lent and not yet confirmed as repaid" value={formatPounds(s.openPounds)} note={count(s.openLoans)} />
          <Kpi label="Due in the next 90 days" value={formatPounds(s.dueWithin90DaysPounds)} note={count(s.dueWithin90Days)} />
          <Kpi label="Past the due date" value={formatPounds(s.overduePounds)} note={count(s.overdue)} tone={s.overdue ? "warn" : undefined} />
          <Kpi label="Received this tax year" value={formatPence(receivedAll)} note="From your own list below" />
        </KpiStrip>
        {waiting > 0 && <p className="text-sm text-ink-700">{count(waiting)} here {waiting === 1 ? "is" : "are"} your own record only, because the operator has not joined. Those figures are self-reported by you.</p>}

        <Card>
          <SectionTitle>By operator</SectionTitle>
          <ul className="divide-y divide-line" aria-label="Your lending by operator">
            {groups.length === 0 && <li className="text-sm text-ink-700">No open loan records. Your payment notes are below.</li>}
            {groups.map((g) => (
              <li key={g.key} className="grid gap-1 py-4 text-sm first:pt-0 last:pb-0 sm:grid-cols-[1fr_auto] sm:gap-4">
                <div>
                  <p className="flex flex-wrap items-center gap-2 font-semibold text-ink-900">
                    <span className="break-words">{g.name ?? about(g.dealIds[0]).title}</span>
                    {!g.joined && <TonePill tone="neutral">Not joined</TonePill>}
                    {g.overdue > 0 && <TonePill tone="rust">{`${g.overdue} past due`}</TonePill>}
                  </p>
                  <p className="mt-0.5 text-ink-700">
                    {count(g.loans)}
                    {g.nextDue ? (g.nextDue < today ? `, repayment due ${formatDate(g.nextDue)} is not confirmed` : `, next due ${formatDate(g.nextDue)}`) : ", all confirmed as repaid"}
                  </p>
                  {!g.joined && (
                    <details className="mt-2">
                      <summary className="cursor-pointer text-ink-700 underline">{g.name ? "Change the name" : "Say who you lent to"}</summary>
                      {g.dealIds.map((id) => (
                        <ActionForm key={id} action={nameOperatorAction} label={`Who you lent to: ${about(id).title}`} className="mt-3 max-w-md">
                          <input type="hidden" name="loan" value={id} />
                          <label className="grid gap-1.5 font-semibold">
                            Operator for {about(id).title}
                            <input name="operatorName" defaultValue={typed.get(id) ?? ""} maxLength={120} autoComplete="off" className="rounded-lg border border-ink-200 px-3 py-2 font-normal" />
                          </label>
                          <p className="text-ink-500">Only you see this. Leave it empty to take it off. It is deleted once they join, and their own name shows instead.</p>
                          <div>
                            <Button type="submit" variant="secondary" size="sm">
                              Save name
                            </Button>
                          </div>
                        </ActionForm>
                      ))}
                    </details>
                  )}
                </div>
                <p className="num font-semibold sm:text-right">
                  {formatPounds(g.openPounds)} <span className="font-normal text-ink-500">open</span>
                </p>
              </li>
            ))}
          </ul>
        </Card>

        <div className="grid gap-6 xl:grid-cols-[1fr_1.9fr] [&>*]:min-w-0">
          <Card>
            <SectionTitle>Due by month</SectionTitle>
            <RepaymentCalendar rows={mine} today={today} />
          </Card>
          <Card>
            <SectionTitle>Every loan</SectionTitle>
            <RepaymentTable rows={rows} extensions={extensions} />
            <p className="mt-4 text-sm text-ink-700">
              Loans that ended before you joined are kept apart, in <Link href="/app/past-loans" className="underline">Past loans</Link>.
            </p>
          </Card>
        </div>

        <Card>
          <SectionTitle aside={<span className="text-sm text-ink-500">Private to you</span>}>Payments you received</SectionTitle>
          <p className="max-w-2xl text-sm text-ink-700">Your own notes, for your yearly summary. Operators and our staff cannot see them here, and they do not confirm a repayment: do that on the loan itself.</p>
          <ActionForm action={addReceiptAction} label="Add a payment you received" className="mt-4 max-w-3xl">
            <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4 [&>*]:min-w-0 [&_input]:w-full [&_select]:w-full">
              <label className="grid gap-1.5 text-sm font-semibold">
                Loan
                <select name="loan" defaultValue={rows.length === 1 ? rows[0].deal_id : ""} className="h-10 min-w-0 rounded-lg border border-ink-200 bg-white px-3 font-normal">
                  <option value="" disabled>
                    Choose a loan
                  </option>
                  {rows.map((r) => (
                    <option key={r.deal_id} value={r.deal_id}>
                      {r.title}
                    </option>
                  ))}
                </select>
              </label>
              <Field label="Date received" name="receivedOn" type="date" />
              <Field label="Capital (£)" name="capital" />
              <Field label="Interest (£)" name="interest" />
            </div>
            <div>
              <Button type="submit" variant="secondary">
                Add payment
              </Button>
            </div>
          </ActionForm>
          {receipts.length > 0 && (
            <ul className="mt-5 divide-y divide-line border-t border-line text-sm" aria-label="Payments you received">
              {receipts.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5">
                  <span>
                    <span className="font-semibold text-ink-900">{about(r.deal_id).title}</span>
                    <span className="block text-ink-500">{formatDate(r.received_on)}</span>
                  </span>
                  <span className="ml-auto text-right">
                    {[r.capital_pence ? `${formatPence(r.capital_pence)} capital` : "", r.interest_pence ? `${formatPence(r.interest_pence)} interest` : ""].filter(Boolean).join(", ")}
                  </span>
                  <ActionForm action={removeReceiptAction} label={`Remove the payment of ${formatDate(r.received_on)}`}>
                    <input type="hidden" name="receiptId" value={r.id} />
                    <Button type="submit" variant="ghost" size="sm">
                      Remove<span className="sr-only"> the payment of {formatDate(r.received_on)}</span>
                    </Button>
                  </ActionForm>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 text-sm">
            <Link href={`/app/lending/summary?year=${year}`} className="font-semibold underline">
              Summary for the {taxYearLabel(year)}
            </Link>
          </p>
        </Card>
        <Notice>We never hold or move money, set rates or sign anything. Loans the operator has not joined, and your payment notes, are your own record only.</Notice>
      </div>
    </>
  );
}

export default function LendingPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content />
    </Suspense>
  );
}
