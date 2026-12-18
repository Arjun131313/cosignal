import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AlertTriangle, ArrowRight, CalendarClock, CheckCircle2, Circle, Clock, KeyRound, MailOpen, MessageSquare, Search, ShieldAlert } from "lucide-react";
import type { MilestoneStateRow, RepaymentRow } from "@/lib/database.types";
import { formatDate, formatPounds } from "@/lib/format";
import { attentionItems, confirmedShare, previewText, upcomingRepayments, type AttentionKind } from "@/lib/member-dashboard";
import { daysUntil, summarise } from "@/lib/repayments";
import { ROLE_LABELS } from "@/lib/roles";
import { requireMember } from "@/lib/session";
import { Kpi, Panel } from "@/components/market/dashboard";
import { RECORD_ONLY_NOTE } from "@/components/deal-ui";
import { PageSkeleton, buttonClass, cx } from "@/components/ui";

export const metadata: Metadata = { title: "Dashboard" };

const ATTENTION_STYLE: Record<AttentionKind, { icon: typeof Clock; tone: string; label: string }> = {
  overdue: { icon: AlertTriangle, tone: "text-rust-700 bg-rust-50", label: "Overdue" },
  disputed: { icon: ShieldAlert, tone: "text-rust-700 bg-rust-50", label: "Disputed" },
  confirm: { icon: KeyRound, tone: "text-amber-700 bg-amber-100", label: "Your key needed" },
  delayed: { icon: Clock, tone: "text-amber-700 bg-amber-100", label: "Delay reported" },
  due_soon: { icon: CalendarClock, tone: "text-ink-700 bg-ink-100", label: "Due soon" },
  invite: { icon: MailOpen, tone: "text-ink-700 bg-ink-100", label: "Invite sent" },
};

async function Dashboard() {
  const { supabase, ctx } = await requireMember("/app");
  const isOperator = ctx.roles.includes("operator");
  const keeps = isOperator || ctx.roles.includes("investor");
  const today = new Date().toISOString().slice(0, 10);

  const [{ data: companyCheck }, { data: dealRows }, { data: repaymentRows }] = await Promise.all([
    isOperator
      ? supabase.from("verification_checks").select("status, checked_at").eq("user_id", ctx.userId).eq("kind", "company").order("checked_at", { ascending: false }).limit(1).maybeSingle()
      : Promise.resolve({ data: null }),
    keeps ? supabase.from("my_deals").select("*").order("created_at", { ascending: false }) : Promise.resolve({ data: [] }),
    keeps ? supabase.rpc("my_repayments") : Promise.resolve({ data: [] as RepaymentRow[] }),
  ]);
  const deals = dealRows ?? [];
  const repayments = repaymentRows ?? [];
  const active = deals.filter((d) => d.status === "active");

  // Milestone statuses for each active loan come from the database, as on the loan pages.
  const stateResults = await Promise.all(active.map((d) => supabase.rpc("deal_milestone_states", { p_deal_id: d.id })));
  const states = new Map<string, MilestoneStateRow[]>(active.map((d, i) => [d.id, stateResults[i].data ?? []]));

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

  const attention = attentionItems(deals, states, repayments, today);
  const summary = summarise(repayments, today);
  const share = confirmedShare(states);
  const upcoming = upcomingRepayments(repayments);
  const keysNeeded = attention.filter((a) => a.kind === "confirm").length;

  const steps = [
    { done: ctx.roles.length > 0, label: "Choose your roles", href: "/app/onboarding" },
    { done: Boolean(ctx.fullName), label: "Complete your profile", href: "/app/profile" },
    { done: ctx.currentLevel === "aal2", label: isOperator ? "Set up two-step sign-in (required for operators)" : "Set up two-step sign-in (recommended)", href: "/app/account/security" },
    ...(isOperator ? [{ done: Boolean(companyCheck), label: "Check your company on Companies House", href: "/app/company" }] : []),
  ];
  const setupLeft = steps.filter((s) => !s.done).length;
  const first = ctx.fullName ? ctx.fullName.split(" ")[0] : null;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brick-600">{ctx.activeRole ? ROLE_LABELS[ctx.activeRole].label : "Member"}</p>
          <h1 className="mt-1 font-display text-3xl text-ink-900 sm:text-4xl">{first ? `Welcome back, ${first}` : "Welcome"}</h1>
          <p className="mt-1 text-sm text-ink-600">
            {attention.length ? `${attention.length} ${attention.length === 1 ? "thing needs" : "things need"} your attention.` : keeps ? "Nothing needs your attention right now." : "Finish setting up to start keeping loan records."}
          </p>
        </div>
        {keeps && (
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

      {keeps && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi label="Open loans" value={String(summary.openLoans)} note={summary.openLoans ? formatPounds(summary.openPounds) : "None yet"} />
          <Kpi label="Due in the next 90 days" value={String(summary.dueWithin90Days)} note={summary.dueWithin90Days ? formatPounds(summary.dueWithin90DaysPounds) : "Nothing due"} />
          <Kpi label="Waiting for your key" value={String(keysNeeded)} note="Steps the other side confirmed" tone={keysNeeded ? "warn" : undefined} />
          <Kpi
            label="Steps confirmed by both"
            value={share.total ? `${share.both} of ${share.total}` : "–"}
            note={summary.overdue ? `${summary.overdue} overdue` : "Across your open loans"}
            tone={summary.overdue ? "warn" : share.total && share.both === share.total ? "good" : undefined}
          />
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          {keeps && (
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
                            <span className="text-ink-500"> · {a.title}</span>
                          </p>
                          <p className="text-sm text-ink-600">{a.detail}</p>
                        </div>
                        <Link href={`/app/deals/${a.dealId}`} className="shrink-0 text-sm text-ink-700 underline">
                          Open<span className="sr-only"> {a.title}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="rounded-xl bg-paper px-4 py-6 text-center text-sm text-ink-600">
                  {deals.length ? "All clear. Nothing is waiting on you." : "No loan records yet. Record a loan you have already agreed, or join one with a code."}
                </p>
              )}
            </Panel>
          )}

          {keeps && (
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
                      <li key={r.deal_id} className="flex items-center justify-between gap-3 rounded-xl bg-paper px-3 py-2.5 text-sm">
                        <div className="min-w-0">
                          <Link href={`/app/deals/${r.deal_id}`} className="font-medium text-ink-900 underline-offset-4 hover:underline">
                            {r.title}
                          </Link>
                          <p className="text-xs text-ink-500">
                            Due {formatDate(r.due_on)}
                            {r.terms_match === false ? " · the two sides recorded different terms" : ""}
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
                <p className="rounded-xl bg-paper px-4 py-6 text-center text-sm text-ink-600">No open repayments.</p>
              )}
            </Panel>
          )}
        </div>

        <div className="space-y-6">
          {setupLeft > 0 && (
            <Panel id="setup" title="Getting set up" sub={`${steps.length - setupLeft} of ${steps.length} done`}>
              <ul className="grid gap-2">
                {steps.map((s) => (
                  <li key={s.label} className="flex items-center justify-between gap-3 rounded-xl bg-paper px-3 py-2.5 text-sm">
                    <span className="flex items-center gap-2">
                      {s.done ? <CheckCircle2 size={16} className="text-signal-600" aria-hidden="true" /> : <Circle size={16} className="text-ink-400" aria-hidden="true" />}
                      {s.label}
                      <span className="sr-only">{s.done ? "(done)" : "(to do)"}</span>
                    </span>
                    <Link href={s.href} className="text-ink-700 underline">
                      {s.done ? "Review" : "Start"}
                    </Link>
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          {keeps && (
            <Panel id="messages" title="Latest messages" sub="From the other side of your loans. Staff never read them.">
              {messageRows?.length ? (
                <ul className="grid gap-2">
                  {messageRows.map((m) => (
                    <li key={m.id}>
                      <Link href={`/app/deals/${m.deal_id}/messages`} className="block rounded-xl bg-paper px-3 py-2.5 text-sm hover:bg-ink-100">
                        <span className="flex items-center justify-between gap-2 text-xs text-ink-500">
                          <span className="truncate">
                            {nameById.get(m.deal_id) ?? "The other side"} · {titleById.get(m.deal_id)}
                          </span>
                          <span className="shrink-0">{formatDate(m.created_at)}</span>
                        </span>
                        <span className="mt-0.5 block text-ink-800">{previewText(m.body)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="flex items-center gap-2 rounded-xl bg-paper px-4 py-4 text-sm text-ink-600">
                  <MessageSquare size={16} aria-hidden="true" className="text-ink-400" /> No messages yet.
                </p>
              )}
            </Panel>
          )}

          <Panel id="marketplace" title="Marketplace" sub="Discovery runs in demonstration mode with fictional operators and developments.">
            <div className="grid gap-2 text-sm">
              <Link href="/marketplace" className="flex items-center justify-between rounded-xl bg-night px-4 py-3 text-white hover:bg-night-2">
                <span className="flex items-center gap-2">
                  <Search size={16} aria-hidden="true" /> Explore the marketplace
                </span>
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              {isOperator ? (
                <>
                  <Link href="/app/track-record" className="flex items-center justify-between rounded-xl bg-paper px-4 py-3 text-ink-800 hover:bg-ink-100">
                    Your track record <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                  <Link href="/demo/operator" className="flex items-center justify-between rounded-xl bg-paper px-4 py-3 text-ink-800 hover:bg-ink-100">
                    See the operator dashboard demonstration <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                </>
              ) : (
                <Link href="/demo/investor" className="flex items-center justify-between rounded-xl bg-paper px-4 py-3 text-ink-800 hover:bg-ink-100">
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
