import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FileText } from "lucide-react";
import { formatDate, formatPounds } from "@/lib/format";
import { byOperator, formatPence, taxYear, taxYearLabel, yearSummary } from "@/lib/lending";
import { REGIONS, STRATEGIES } from "@/lib/marketplace/types";
import { NOT_SAID, portfolio } from "@/lib/portfolio";
import { summarise } from "@/lib/repayments";
import { requireMember } from "@/lib/session";
import { ActionForm } from "@/components/action-form";
import { TonePill } from "@/components/deal-ui";
import { Kpi, KpiStrip } from "@/components/market/dashboard";
import { Button, Card, Field, Notice, PageHeader, PageSkeleton, SectionTitle, buttonClass, cx } from "@/components/ui";
import { addReceiptAction, labelLoanAction, nameOperatorAction, removeReceiptAction } from "./actions";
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
  const { failed, rows, deals, typed, receipts, about, extensions, labels } = await loadLending(supabase);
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
  const spread = portfolio(rows, receipts, labels, extensions, about, today);
  const labelOf = new Map(labels.map((l) => [l.deal_id, l]));
  const openRows = rows.filter((r) => r.outcome === "outstanding" || r.outcome === "overdue");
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
                    <details className="fold mt-2">
                      <summary>{g.name ? "Change the name" : "Say who you lent to"}</summary>
                      {g.dealIds.map((id) => (
                        <ActionForm key={id} action={nameOperatorAction} label={`Who you lent to: ${about(id).title}`} className="mt-3 max-w-md">
                          <input type="hidden" name="loan" value={id} />
                          <label className="grid gap-1.5 font-semibold">
                            Operator for {about(id).title}
                            <input name="operatorName" defaultValue={typed.get(id) ?? ""} maxLength={120} autoComplete="off" className="control" />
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
          <p className="mt-4 text-sm text-ink-700">
            Loans that ended before you joined are kept apart, in <Link href="/app/past-loans" className="underline">Past loans</Link>.
          </p>
        </Card>

        <Card id="spread">
          <SectionTitle aside={<span className="text-sm text-ink-500">Private to you</span>}>Where your money is</SectionTitle>
          <dl className="flex flex-wrap gap-x-10 gap-y-3 text-sm">
            <div>
              <dt className="text-ink-500">Capital still out</dt>
              <dd className="num mt-0.5 text-lg font-semibold text-ink-900">{formatPounds(spread.outstanding)}</dd>
            </div>
            <div>
              <dt className="text-ink-500">Capital returned</dt>
              <dd className="num mt-0.5 text-lg font-semibold text-ink-900">{formatPounds(spread.returned)}</dd>
            </div>
            <div>
              <dt className="text-ink-500">Finished and overdue loans</dt>
              <dd className="mt-0.5 font-semibold text-ink-900">
                {[
                  `${spread.history.onTime} repaid on time`,
                  `${spread.history.late} repaid late`,
                  ...(spread.history.repaid ? [`${spread.history.repaid} repaid, not confirmed as on time`] : []),
                  ...(spread.history.unsupported ? [`${spread.history.unsupported} marked repaid, transfer not confirmed`] : []),
                  `${spread.history.overdue} past due`,
                ].join(", ")}
              </dd>
            </div>
          </dl>
          <p className="mt-3 max-w-2xl text-sm text-ink-600">Capital you noted as received below is taken off, even if the operator has not confirmed it. Past due is counted from the date first agreed. This adds up your own records and is not advice.</p>
          {spread.outstanding > 0 && (
            <div className="mt-5 grid gap-x-10 gap-y-6 lg:grid-cols-2">
              {spread.views
                .filter((v) => v.slices.length > 1 || v.slices[0]?.name !== NOT_SAID)
                .map((v) => (
                  <section key={v.key} aria-labelledby={`by-${v.key}`}>
                    <h3 id={`by-${v.key}`} className="text-sm font-semibold text-ink-900">
                      {v.title}
                    </h3>
                    <ul className="mt-2 grid gap-2.5 text-sm">
                      {v.slices.map((s) => (
                        <li key={s.name}>
                          <p className="flex justify-between gap-4">
                            <span className={cx("min-w-0 break-words", s.name === NOT_SAID ? "text-ink-500" : "text-ink-900")}>{s.name}</span>
                            <span className="num whitespace-nowrap">
                              {formatPounds(s.pounds)} <span className="text-ink-500">{Math.round(s.share * 100)}%</span>
                            </span>
                          </p>
                          <span aria-hidden="true" className="mt-1 block h-1.5 overflow-hidden rounded-full bg-ink-100">
                            <span className={cx("block h-full rounded-full", s.name === "Past the due date" ? "bg-rust-700" : s.name === NOT_SAID ? "bg-ink-300" : "bg-ink-900")} style={{ width: `${Math.max(1, s.share * 100)}%` }} />
                          </span>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
            </div>
          )}
          {openRows.length > 0 && (
            <details className="fold mt-5 text-sm">
              <summary>Label your loans by project, area and strategy</summary>
              <p className="mt-2 text-ink-600">Only you see these. If a loan began with an introduction, we fill these in from the operator’s project page. They are the operator’s own words, so change anything that is wrong.</p>
              {openRows.map((r) => {
                const l = labelOf.get(r.deal_id);
                return (
                  <ActionForm key={r.deal_id} action={labelLoanAction} label={`Label: ${r.title}`} className="mt-4 border-t border-line pt-4">
                    <input type="hidden" name="loan" value={r.deal_id} />
                    <p className="font-semibold text-ink-900">{r.title}</p>
                    <div className="grid items-end gap-3 sm:grid-cols-3 [&>*]:min-w-0">
                      <label className="grid gap-1.5">
                        Project
                        <input name="project" defaultValue={l?.project ?? ""} maxLength={120} autoComplete="off" className="control w-full" />
                      </label>
                      {(
                        [
                          ["region", "Area", REGIONS, l?.region],
                          ["strategy", "Strategy", STRATEGIES, l?.strategy],
                        ] as const
                      ).map(([name, words, options, value]) => (
                        <label key={name} className="grid gap-1.5">
                          {words}
                          <select name={name} defaultValue={value ?? ""} className="control w-full">
                            <option value="">Not said</option>
                            {options.map((o) => (
                              <option key={o}>{o}</option>
                            ))}
                          </select>
                        </label>
                      ))}
                    </div>
                    <div>
                      <Button type="submit" variant="secondary" size="sm">
                        Save label<span className="sr-only"> for {r.title}</span>
                      </Button>
                    </div>
                  </ActionForm>
                );
              })}
            </details>
          )}
        </Card>

        <Card>
          <SectionTitle aside={<span className="text-sm text-ink-500">Private to you</span>}>Payments you received</SectionTitle>
          <p className="max-w-2xl text-sm text-ink-700">Your own notes, for your yearly summary. Operators and our staff cannot see them here, and they do not confirm a repayment: do that on the loan itself.</p>
          <ActionForm action={addReceiptAction} label="Add a payment you received" className="mt-4 max-w-3xl">
            <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4 [&>*]:min-w-0 [&_input]:w-full [&_select]:w-full">
              <label className="grid gap-1.5 text-sm font-semibold">
                Loan
                <select name="loan" defaultValue={rows.length === 1 ? rows[0].deal_id : ""} className="control">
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
                    <Button type="submit" variant="ghost" size="sm" className="max-sm:-ml-3">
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
        <p className="text-xs text-ink-600">We never hold or move money, set rates or sign anything. Loans the operator has not joined, and your payment notes, are your own record only.</p>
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
