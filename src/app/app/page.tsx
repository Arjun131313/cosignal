import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AlertTriangle, ArrowRight, CalendarClock, Clock, Hourglass, KeyRound, ListChecks, MailOpen, MessageSquare, Search, ShieldAlert } from "lucide-react";
import type { RepaymentRow } from "@/lib/database.types";
import { formatDate, formatPounds } from "@/lib/format";
import { statesByDeal } from "@/lib/milestones";
import { attentionItems, confirmedShare, previewText, upcomingRepayments, type AttentionKind } from "@/lib/member-dashboard";
import { daysUntil, summarise } from "@/lib/repayments";
import { requireMember } from "@/lib/session";
import { monthLabel } from "@/lib/track-record";
import { START_PATH } from "@/lib/setup";
import { loadSetup } from "@/lib/setup-facts";
import { Kpi, KpiStrip, Panel } from "@/components/market/dashboard";
import { RECORD_ONLY_NOTE } from "@/components/deal-ui";
import { LoanInvites } from "@/components/loan-invites";
import { SetupSteps } from "@/components/setup-steps";
import { PageSkeleton, buttonClass, cx } from "@/components/ui";

export const metadata: Metadata = { title: "Dashboard" };

const ATTENTION_STYLE: Record<AttentionKind, { icon: typeof Clock; tone: string; label: string }> = {
  overdue: { icon: AlertTriangle, tone: "text-rust-700 bg-rust-50", label: "Overdue" },
  disputed: { icon: ShieldAlert, tone: "text-rust-700 bg-rust-50", label: "Disputed" },
  confirm: { icon: KeyRound, tone: "text-amber-700 bg-amber-100", label: "Your key needed" },
  delayed: { icon: Clock, tone: "text-amber-700 bg-amber-100", label: "Delay reported" },
  extension: { icon: Hourglass, tone: "text-amber-700 bg-amber-100", label: "More time asked for" },
  plan: { icon: ListChecks, tone: "text-ink-700 bg-ink-100", label: "Repayment plan needed" },
  due_soon: { icon: CalendarClock, tone: "text-ink-700 bg-ink-100", label: "Due soon" },
  invite: { icon: MailOpen, tone: "text-ink-700 bg-ink-100", label: "Invite sent" },
};

async function Dashboard() {
  const { supabase, ctx } = await requireMember("/app");
  const isOperator = ctx.roles.includes("operator");
  const keeps = isOperator || ctx.roles.includes("investor");
  const today = new Date().toISOString().slice(0, 10);

  const [setup, { data: dealRows }, { data: repaymentRows }, { data: codesLeft }, { data: extensions }, { data: routes }, { data: drafts }] = await Promise.all([
    loadSetup(),
    keeps ? supabase.from("my_deals").select("*").order("created_at", { ascending: false }) : Promise.resolve({ data: [] }),
    keeps ? supabase.rpc("my_repayments") : Promise.resolve({ data: [] as RepaymentRow[] }),
    ctx.currentLevel === "aal2" ? supabase.rpc("two_step_backup_codes_left") : Promise.resolve({ data: null }),
    supabase.from("loan_extensions").select("*"),
    supabase.from("repayment_plan_events").select("deal_id").eq("kind", "route"),
    isOperator && ctx.currentLevel === "aal2" ? supabase.rpc("my_monthly_drafts") : Promise.resolve({ data: null }),
  ]);
  const unsent = (drafts ?? []).filter((d) => !d.sent_at);
  const deals = dealRows ?? [];
  const repayments = repaymentRows ?? [];
  const active = deals.filter((d) => d.status === "active");

  // Milestone statuses for each active loan come from the database, as on the loan pages.
  const { data: stateRows } = active.length ? await supabase.rpc("my_milestone_states") : { data: [] };
  const states = statesByDeal(active, stateRows ?? []);

  // Latest messages from the other side. Only the two parties can read them (database rules).
  const { data: messageRows } = active.length
    ? await supabase
        .from("deal_messages")
        .select("id, deal_id, sender_id, body, created_at")
        .in("deal_id", active.map((d) => d.id))
        .neq("sender_id", ctx.userId)
        .order("created_at", { ascending: false })
        .limit(4)
    : { data: [] };
  const titleById = new Map(deals.map((d) => [d.id, d.title]));
  const nameById = new Map(deals.map((d) => [d.id, d.counterparty_name]));

  const attention = attentionItems(deals, states, repayments, today, { extensions: extensions ?? [], planned: new Set(routes?.map((r) => r.deal_id)) });
  const summary = summarise(repayments, today);
  const share = confirmedShare(states);
  const upcoming = upcomingRepayments(repayments);
  const keysNeeded = attention.filter((a) => a.kind === "confirm").length;

  const left = setup?.progress.left ?? 0;
  // Before the first loan there is nothing to report, so the steps stand alone instead of a page of empty panels.
  const started = keeps && deals.length > 0;
  // Smaller jobs that are not about one loan. One quiet list, below the figures.
  const todo: { title: string; text: string; href: string; action: string }[] = [];
  if (unsent.length) {
    const one = unsent.length === 1;
    todo.push({ title: `${one ? "1 monthly update" : `${unsent.length} monthly updates`} to check`, text: `Your ${monthLabel(unsent[0].month)} update${one ? " is" : "s are"} drafted from the loan record.`, href: "/app/monthly-updates", action: "Check and send" });
  }
  if (started && setup?.progress.next) {
    todo.push({ title: "Finish getting set up", text: `${setup.progress.done} of ${setup.progress.needed} steps done. Next: ${setup.progress.next.title.toLowerCase()}.`, href: START_PATH, action: "See the steps" });
  }
  if (codesLeft === 0) todo.push({ title: "Make your backup codes", text: "If you lose your phone, a backup code is the quickest way back in.", href: "/app/account/security", action: "Make backup codes" });
  const first = ctx.fullName ? ctx.fullName.split(" ")[0] : null;

  const todoList = todo.length > 0 && (
        <ul aria-label="Also to do" className="divide-y divide-line rounded-[var(--radius-card)] border border-line bg-paper px-5 text-sm">
          {todo.map((t) => (
            <li key={t.href} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3">
              <p className="min-w-0 text-ink-700">
                <span className="font-semibold text-ink-900">{t.title}.</span> {t.text}
              </p>
              <Link href={t.href} className={buttonClass("secondary", "sm", "shrink-0")}>
                {t.action}
              </Link>
            </li>
          ))}
        </ul>
      );

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[1.75rem] leading-tight text-ink-900">{`Welcome${deals.length ? " back" : ""}${first ? `, ${first}` : ""}`}</h1>
          <p className="mt-1 text-sm text-ink-600">
            {attention.length ? `${attention.length} ${attention.length === 1 ? "thing needs" : "things need"} your attention.` : left && !started ? "Finish getting set up below." : keeps ? "Nothing needs your attention right now." : "There is nothing for you to do here yet."}
          </p>
        </div>
        {keeps && (started || !left) && (
          <div className="flex flex-wrap gap-2">
            <Link href="/app/deals/join" className={buttonClass("secondary")}>
              Join with a code
            </Link>
            <Link href="/app/deals/new" className={buttonClass("primary")}>
              Record a loan
            </Link>
          </div>
        )}
      </header>

      <LoanInvites />

      {setup && left > 0 && !started && (
        <Panel
          id="setup"
          title="Getting started"
          sub={`${setup.progress.done} of ${setup.progress.needed} done.`}
          action={
            <Link href={START_PATH} className="text-sm text-ink-700 underline underline-offset-4">
              What we ask for, and what we do not
            </Link>
          }
        >
          <SetupSteps steps={setup.steps.filter((x) => !x.optional)} nextKey={setup.progress.next?.key} label="Your steps" />
        </Panel>
      )}

      {started && (
        <KpiStrip label="Overview">
          <Kpi label="Open loans" value={String(summary.openLoans)} note={summary.openLoans ? formatPounds(summary.openPounds) : "None yet"} />
          <Kpi label="Due in the next 90 days" value={String(summary.dueWithin90Days)} note={summary.dueWithin90Days ? formatPounds(summary.dueWithin90DaysPounds) : "Nothing due"} />
          <Kpi label="Waiting for your key" value={String(keysNeeded)} note="Steps the other side confirmed" tone={keysNeeded ? "warn" : undefined} />
          <Kpi
            label="Steps confirmed by both"
            value={share.total ? `${share.both} of ${share.total}` : "–"}
            note={summary.overdue ? `${summary.overdue} overdue` : "Across your open loans"}
            tone={summary.overdue ? "warn" : share.total && share.both === share.total ? "good" : undefined}
          />
        </KpiStrip>
      )}

      {!started && todoList}

      <div className={cx("grid gap-6", started && "xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] [&>*]:min-w-0")}>
        {started && <div className="min-w-0 space-y-6">
            <Panel id="attention" title="Needs your attention" sub="Ordered by urgency. Every status comes from what both sides recorded." action={<Link href="/app/deals" className="text-sm text-ink-700 underline">All loan records</Link>}>
              {attention.length ? (
                <ul className="divide-y divide-line">
                  {attention.slice(0, 8).map((a, i) => {
                    const s = ATTENTION_STYLE[a.kind];
                    return (
                      <li key={`${a.dealId}-${a.kind}-${i}`} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                        <span className={cx("mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full", s.tone)}>
                          <s.icon size={16} aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm">
                            <span className="font-semibold text-ink-900">{s.label}</span>
                            <span className="text-ink-600">, {a.title}</span>
                          </p>
                          <p className="text-sm text-ink-600">{a.detail}</p>
                        </div>
                        <Link href={`/app/deals/${a.dealId}`} className={buttonClass("secondary", "sm", "shrink-0")}>
                          Open<span className="sr-only"> {a.title}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="rounded-lg bg-paper px-4 py-6 text-center text-sm text-ink-600">
                  {deals.length ? "All clear. Nothing is waiting on you." : "No loan records yet. Record a loan you have already agreed, or join one with a code."}
                </p>
              )}
            </Panel>

            {todoList}

            <Panel
              id="repayments"
              title="Upcoming repayments"
              sub="Due dates from the terms you recorded."
              action={
                <Link href="/app/repayments" className="text-sm text-ink-700 underline">
                  Calendar and reports
                </Link>
              }
            >
              {upcoming.length ? (
                <ul className="grid gap-2">
                  {upcoming.map((r) => {
                    const days = daysUntil(r.due_on, today);
                    return (
                      <li key={r.deal_id} className="flex items-center justify-between gap-3 rounded-lg bg-paper px-3 py-2.5 text-sm">
                        <div className="min-w-0">
                          <Link href={`/app/deals/${r.deal_id}`} className="font-medium text-ink-900 underline-offset-4 hover:underline">
                            {r.title}
                          </Link>
                          <p className="text-xs text-ink-500">
                            Due {formatDate(r.due_on)}
                            {r.terms_match === false ? ", the two sides recorded different terms" : ""}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="num font-semibold text-ink-900">{formatPounds(r.amount_pounds)}</p>
                          <p className={cx("text-xs", r.outcome === "overdue" ? "text-rust-700" : days <= 30 ? "text-amber-700" : "text-ink-500")}>
                            {r.outcome === "overdue" ? `${-days} days overdue` : days === 0 ? "Today" : `In ${days} days`}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="rounded-lg bg-paper px-4 py-6 text-center text-sm text-ink-600">No open repayments.</p>
              )}
            </Panel>
        </div>}

        <div className="min-w-0 space-y-6">
          {started && (
            <Panel id="messages" title="Latest messages" sub="From the other side of your loans. Staff see a message only if one of you reports it.">
              {messageRows?.length ? (
                <ul className="grid gap-2">
                  {messageRows.map((m) => (
                    <li key={m.id}>
                      <Link href={`/app/deals/${m.deal_id}/messages`} className="block rounded-lg bg-paper px-3 py-2.5 text-sm hover:bg-ink-100">
                        <span className="flex items-center justify-between gap-2 text-xs text-ink-500">
                          <span className="truncate">
                            {nameById.get(m.deal_id) ?? "The other side"}, {titleById.get(m.deal_id)}
                          </span>
                          <span className="shrink-0">{formatDate(m.created_at)}</span>
                        </span>
                        <span className="mt-0.5 block text-ink-800">{previewText(m.body)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="flex items-center gap-2 rounded-lg bg-paper px-4 py-4 text-sm text-ink-600">
                  <MessageSquare size={16} aria-hidden="true" className="text-ink-400" /> No messages yet.
                </p>
              )}
            </Panel>
          )}

          <Panel id="marketplace" title="Marketplace" sub="Discovery runs in demonstration mode with fictional operators and developments.">
            <div className="grid gap-2 text-sm">
              <Link href="/marketplace" className="flex items-center justify-between rounded-lg bg-night px-4 py-3 text-white hover:bg-night-2">
                <span className="flex items-center gap-2">
                  <Search size={16} aria-hidden="true" /> Explore the marketplace
                </span>
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              {isOperator ? (
                <>
                  <Link href="/app/track-record" className="flex items-center justify-between rounded-lg bg-paper px-4 py-3 text-ink-800 hover:bg-ink-100">
                    Your track record <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                  <Link href="/demo/operator" className="flex items-center justify-between rounded-lg bg-paper px-4 py-3 text-ink-800 hover:bg-ink-100">
                    See the operator dashboard demonstration <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                </>
              ) : (
                <Link href="/demo/investor" className="flex items-center justify-between rounded-lg bg-paper px-4 py-3 text-ink-800 hover:bg-ink-100">
                  See the investor dashboard demonstration <ArrowRight size={16} aria-hidden="true" />
                </Link>
              )}
            </div>
          </Panel>
        </div>
      </div>

      {keeps && <p className="text-xs text-ink-500">{RECORD_ONLY_NOTE}</p>}
    </div>
  );
}

export default function AppHome() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Dashboard />
    </Suspense>
  );
}
