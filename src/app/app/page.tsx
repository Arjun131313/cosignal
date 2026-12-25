import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import type { RepaymentRow } from "@/lib/database.types";
import { statesByDeal } from "@/lib/milestones";
import { iAsked, otherLabel } from "@/lib/member-introductions";
import { attentionItems, type AttentionKind } from "@/lib/member-dashboard";
import { requireMember } from "@/lib/session";
import { monthLabel } from "@/lib/track-record";
import { START_PATH } from "@/lib/setup";
import { loadSetup } from "@/lib/setup-facts";
import { FoundForYou } from "@/components/found-for-you";
import { LoanInvites } from "@/components/loan-invites";
import { LoanList } from "@/components/loan-list";
import { SetupSteps } from "@/components/setup-steps";
import { Card, PageSkeleton, SectionTitle, buttonClass, cx } from "@/components/ui";

export const metadata: Metadata = { title: "Home" };

const ATTENTION: Record<AttentionKind, { label: string; action: string; tone: string }> = {
  overdue: { label: "Overdue", action: "Open the loan", tone: "text-rust-700" },
  disputed: { label: "Disputed", action: "See the dispute", tone: "text-rust-700" },
  confirm: { label: "Please confirm", action: "Answer", tone: "text-ink-900" },
  delayed: { label: "Delay reported", action: "See the delay", tone: "text-amber-700" },
  extension: { label: "More time asked for", action: "Answer", tone: "text-ink-900" },
  plan: { label: "Repayment plan needed", action: "Write the plan", tone: "text-ink-900" },
  due_soon: { label: "Due soon", action: "Open the loan", tone: "text-ink-900" },
  invite: { label: "Invitation sent", action: "Open the loan", tone: "text-ink-900" },
};

/** Loans shown here. The rest are one press away. */
const LOANS_SHOWN = 5;
const JOBS_SHOWN = 6;

type Job = { key: string; label: string; about?: string; text: string; href: string; action: string; tone?: string; trouble?: boolean };

async function Dashboard() {
  const { supabase, ctx } = await requireMember("/app");
  const isOperator = ctx.roles.includes("operator");
  const keeps = isOperator || ctx.roles.includes("investor");
  const today = new Date().toISOString().slice(0, 10);

  const [setup, { data: dealRows }, { data: repaymentRows }, { data: codesLeft }, { data: extensions }, { data: routes }, { data: drafts }, { data: intros }, { data: contacts }] = await Promise.all([
    loadSetup(),
    keeps ? supabase.from("my_deals").select("*").order("created_at", { ascending: false }) : Promise.resolve({ data: [] }),
    keeps ? supabase.rpc("my_repayments") : Promise.resolve({ data: [] as RepaymentRow[] }),
    ctx.currentLevel === "aal2" ? supabase.rpc("two_step_backup_codes_left") : Promise.resolve({ data: null }),
    supabase.from("loan_extensions").select("*"),
    supabase.from("repayment_plan_events").select("deal_id").eq("kind", "route"),
    isOperator && ctx.currentLevel === "aal2" ? supabase.rpc("my_monthly_drafts") : Promise.resolve({ data: null }),
    keeps ? supabase.rpc("my_introductions") : Promise.resolve({ data: null }),
    isOperator && ctx.currentLevel === "aal2" ? supabase.rpc("my_contacts") : Promise.resolve({ data: null }),
  ]);
  const unsent = (drafts ?? []).filter((d) => !d.sent_at);
  const deals = dealRows ?? [];
  const repayments = repaymentRows ?? [];
  const active = deals.filter((d) => d.status === "active");

  // Milestone statuses for each active loan come from the database, as on the loan pages.
  const { data: stateRows } = active.length ? await supabase.rpc("my_milestone_states") : { data: [] };
  const states = statesByDeal(active, stateRows ?? []);

  const attention = attentionItems(deals, states, repayments, today, { extensions: extensions ?? [], planned: new Set(routes?.map((r) => r.deal_id)) });
  const left = setup?.progress.left ?? 0;
  const started = keeps && deals.length > 0;

  // One list, most urgent first: loans, then the smaller jobs that are not about one loan.
  const jobs: Job[] = attention.map((a, i) => ({ key: `${a.dealId}-${a.kind}-${i}`, label: ATTENTION[a.kind].label, about: a.title, text: a.detail, href: `/app/deals/${a.dealId}${a.part ? `#${a.part}` : ""}`, action: ATTENTION[a.kind].action, tone: ATTENTION[a.kind].tone, trouble: ["overdue", "disputed", "delayed"].includes(a.kind) }));
  for (const i of intros ?? []) {
    if (i.status !== "requested" || iAsked(i) === !i.question_open) continue;
    jobs.push({ key: `intro-${i.id}`, label: iAsked(i) ? "A question for you" : "Introduction to answer", about: i.listing_title, text: iAsked(i) ? "They want to know something before they answer." : `${otherLabel(i)} would like to be introduced.`, href: `/app/introductions/${i.id}`, action: iAsked(i) ? "Answer" : "Read and answer" });
  }
  for (const c of contacts ?? []) if (c.follow_up_on && c.follow_up_on <= today) jobs.push({ key: `contact-${c.id}`, label: "Follow up", about: c.label, text: "You asked to be reminded about this investor.", href: `/app/contacts/${c.id}`, action: "Open your notes" });
  if (unsent.length) {
    const one = unsent.length === 1;
    jobs.push({ key: "updates", label: `${one ? "1 monthly update" : `${unsent.length} monthly updates`} to check`, text: `Your ${monthLabel(unsent[0].month)} update${one ? " is" : "s are"} drafted from the loan record.`, href: "/app/monthly-updates", action: "Check and send" });
  }
  if (started && setup?.progress.next) {
    jobs.push({ key: "setup", label: "Finish getting set up", text: `${setup.progress.done} of ${setup.progress.needed} steps done. Next: ${setup.progress.next.title.toLowerCase()}.`, href: START_PATH, action: "See the steps" });
  }
  if (codesLeft === 0) jobs.push({ key: "codes", label: "Make your backup codes", text: "If you lose your phone, a backup code is the quickest way back in.", href: "/app/account/security", action: "Make backup codes" });
  // A long list is cut short, but never at the cost of something that has gone wrong.
  const shown = jobs.filter((j, i) => i < JOBS_SHOWN || j.trouble);
  const first = ctx.fullName ? ctx.fullName.split(" ")[0] : null;
  const setupFirst = Boolean(setup && left > 0 && !started);
  const open = deals.filter((d) => d.status !== "withdrawn");

  return (
    <div className="max-w-4xl space-y-8">
      <h1 className="font-display text-[1.75rem] leading-tight text-ink-900 sm:text-[2rem]">{`Welcome${deals.length ? " back" : ""}${first ? `, ${first}` : ""}`}</h1>

      <LoanInvites />

      {setup && setupFirst && (
        <Card>
          <SectionTitle aside={<span className="text-sm text-ink-600">{`${setup.progress.done} of ${setup.progress.needed} done`}</span>}>Getting started</SectionTitle>
          <SetupSteps steps={setup.steps.filter((x) => !x.optional)} nextKey={setup.progress.next?.key} label="Your steps" brief />
          <p className="mt-5 border-t border-line pt-4 text-sm">
            <Link href={START_PATH} className="text-ink-700 underline underline-offset-4">
              What we ask for, and what we do not
            </Link>
          </p>
        </Card>
      )}

      {jobs.length > 0 && (
        <section aria-labelledby="todo">
          <h2 id="todo" className="font-display text-xl text-ink-900">
            {setupFirst ? "Also to do" : "What to do next"}
          </h2>
          <Card flush className="mt-3 overflow-hidden">
            <ul className="divide-y divide-line" aria-label="What to do next">
              {shown.map((j, i) => (
                <li key={j.key} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-6">
                  <div className="min-w-0">
                    <p className="text-ink-600">
                      <span className={cx("font-semibold", j.tone ?? "text-ink-900")}>{j.label}</span>
                      {j.about && `: ${j.about}`}
                    </p>
                    <p className="mt-0.5 text-sm text-ink-700">{j.text}</p>
                  </div>
                  <Link href={j.href} className={buttonClass(i === 0 && !setupFirst ? "primary" : "secondary", "md", "shrink-0 max-sm:self-start")}>
                    {j.action}
                    {j.about && <span className="sr-only">: {j.about}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
          {jobs.length > shown.length && <p className="mt-3 text-sm text-ink-600">{`${jobs.length - shown.length} more. They appear here as you finish the ones above, and each loan shows its own.`}</p>}
        </section>
      )}
      {!jobs.length && !setupFirst && <p className="text-ink-600">{keeps ? "Nothing needs you right now." : "There is nothing for you to do here yet."}</p>}

      {ctx.roles.includes("investor") && <FoundForYou supabase={supabase} />}

      {keeps && (started || !left) && (
        <section aria-labelledby="loans">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="loans" className="font-display text-xl text-ink-900">
              Your loans
            </h2>
            <div className="flex flex-wrap gap-2">
              <Link href="/app/deals/join" className={buttonClass("ghost")}>
                Join with a code
              </Link>
              <Link href="/app/deals/new" className={buttonClass("secondary")}>
                Record a loan
              </Link>
            </div>
          </div>
          {open.length ? (
            <Card flush className="mt-3 overflow-hidden">
              <LoanList deals={open.slice(0, LOANS_SHOWN)} states={stateRows ?? []} loans={repayments} extensions={extensions ?? []} />
            </Card>
          ) : (
            <p className="mt-2 text-ink-600">None yet. Record a loan you have already agreed, or join one with the code you were sent.</p>
          )}
          {open.length > LOANS_SHOWN && (
            <Link href="/app/deals" className="mt-3 inline-block text-sm text-ink-700 underline underline-offset-4">
              See all {open.length} loans
            </Link>
          )}
        </section>
      )}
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
