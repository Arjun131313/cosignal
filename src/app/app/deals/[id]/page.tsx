import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { MilestoneStatus } from "@/lib/database.types";
import { formatDate, formatDateTime } from "@/lib/format";
import { EVENT_LABELS, PARTY_LABELS, STATUS_LABELS, availableActions, currentTerms, describeTerms, isComplete, otherParty, outOfOrderWarning, progress, termsDifferences } from "@/lib/milestones";
import { MEMBER_INTEGRITY_NOTICE } from "@/lib/integrity";
import { requireMember } from "@/lib/session";
import { KeyState, StatusPill, TonePill, TwoKeys } from "@/components/deal-ui";
import { Button, Card, Notice, PageHeader, PageSkeleton, SectionTitle, buttonClass, cx } from "@/components/ui";
import { loanNow } from "@/lib/loan-summary";
import { withdrawInviteAction } from "../actions";
import { Repayment } from "./repayment";
import { Security } from "./security";
import { LoanParts, LoanSummary } from "./summary";
import { LoanReviews, ProgressUpdates } from "./updates";
import { MilestoneActionForm, NewCodeForm, TermsCorrectionForm } from "../forms";

export const metadata: Metadata = { title: "Loan record" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function Content({ params, searchParams }: PageProps<"/app/deals/[id]">) {
  const { id } = await params;
  const { reported } = await searchParams;
  const { supabase } = await requireMember(`/app/deals/${encodeURIComponent(id)}`);
  if (!UUID.test(id)) notFound();
  const { data: deal } = await supabase.from("my_deals").select("*").eq("id", id).maybeSingle();
  if (!deal) notFound();

  const [termsRes, statesRes, eventsRes, messagesRes, integrityRes, closedRes, namesRes, pausedRes, loanRes, extensionsRes] = await Promise.all([
    supabase.from("deal_terms").select("*").eq("deal_id", id).order("id"),
    supabase.rpc("deal_milestone_states", { p_deal_id: id }),
    supabase.from("milestone_events").select("*").eq("deal_id", id).order("id"),
    deal.status === "active" ? supabase.from("deal_messages").select("id", { count: "exact", head: true }).eq("deal_id", id) : Promise.resolve({ count: 0 }),
    deal.status === "active" ? supabase.rpc("deal_integrity_status", { p_deal_id: id }) : Promise.resolve({ data: "clear" as const }),
    supabase.rpc("other_side_closed_at", { p_deal_id: id }),
    supabase.rpc("deal_name_changes", { p_deal_id: id }),
    supabase.rpc("other_side_paused", { p_deal_id: id }),
    supabase.rpc("my_repayments").eq("deal_id", id).maybeSingle(),
    supabase.from("loan_extensions").select("*").eq("deal_id", id),
  ]);
  const integrity = integrityRes.data ?? "clear";
  const terms = termsRes.data ?? [];
  const milestones = statesRes.data ?? [];
  const events = eventsRes.data ?? [];
  const me = deal.my_side;
  const them = otherParty(me);
  const theirName = deal.counterparty_name || `The ${PARTY_LABELS[them].toLowerCase()}`;
  const who = (party: typeof me) => (party === me ? "You" : theirName);
  const current = currentTerms(terms);
  const diffs = termsDifferences(terms);
  const p = progress(milestones.map((m) => m.status as MilestoneStatus));
  const titleById = new Map(milestones.map((m) => [m.id, m.title]));
  const now = loanNow(deal.status, milestones, me);
  const today = new Date().toISOString().slice(0, 10);
  const isActive = deal.status === "active";
  const names = namesRes.data ?? [];
  const theirNames = names.filter((n) => n.party === them);
  const lastName = theirNames[theirNames.length - 1];

  return (
    <>
      <PageHeader
        title={deal.title}
        sub={
          <>
            You are the {PARTY_LABELS[me].toLowerCase()}
            {deal.counterparty_name ? `; ${deal.counterparty_name} is the ${PARTY_LABELS[them].toLowerCase()}` : ""}. Started {formatDate(deal.created_at)}
            {deal.accepted_at ? `, joined by both on ${formatDate(deal.accepted_at)}` : ""}.
          </>
        }
        actions={
          isActive ? (
            <Link href={`/app/deals/${id}/messages`} className={buttonClass("secondary")}>
              Messages{messagesRes.count ? ` (${messagesRes.count})` : ""}
            </Link>
          ) : undefined
        }
      />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
        {closedRes.data && (
          <Notice title={`The ${PARTY_LABELS[them].toLowerCase()} closed their account on ${formatDate(closedRes.data)}`}>
            They can no longer confirm steps or read messages. This record and its history stay, except any earlier names, which are deleted. Closing an account does not change what either of you owes.
          </Notice>
        )}
        {pausedRes.data && !closedRes.data && (
          <Notice kind="warn" title={`Our staff have paused the ${PARTY_LABELS[them].toLowerCase()}'s account`}>
            For now they cannot confirm steps, read messages or do anything else on the site. We cannot tell you why, and a pause does not mean they did something wrong. Your record stays, and a pause does not change what either of you owes.
          </Notice>
        )}
        {lastName && (
          <Notice kind="warn" title={`The ${PARTY_LABELS[them].toLowerCase()} changed the name on their account`}>
            On {formatDate(lastName.changed_at)} it changed from {lastName.old_name} to {lastName.new_name}. People change their name for ordinary reasons. If you did not expect it, check with them in a way you already trust before any money moves.
          </Notice>
        )}
        {integrity !== "clear" && (
          <div role="status" data-testid="integrity-notice" className="rounded-[var(--radius-card)] border border-amber-500/40 bg-amber-100 px-4 py-3 text-sm text-amber-700">
            <p className="font-semibold">{MEMBER_INTEGRITY_NOTICE[integrity].title}</p>
            <p className="mt-1">{MEMBER_INTEGRITY_NOTICE[integrity].body}</p>
          </div>
        )}

        {deal.status === "invited" && (
          <Card>
            <SectionTitle>Waiting for the other party</SectionTitle>
            <p className="text-sm text-ink-700">
              {deal.is_creator
                ? `Send the invitation you were given to the ${PARTY_LABELS[them].toLowerCase()}. It expires on ${formatDate(deal.invite_expires_at)}. Milestones can be confirmed once they join. If it went to the wrong person, or they signed up with a mistyped email address, withdraw this record and start a new one.`
                : "The other party has not finished joining yet."}
            </p>
            {deal.is_creator && (
              <div className="mt-4 grid gap-4">
                <NewCodeForm dealId={id} fromOperator={me === "operator"} />
                <details className="fold text-sm">
                  <summary>Withdraw this record</summary>
                  <form action={withdrawInviteAction} className="mt-2 grid justify-items-start gap-2">
                    <input type="hidden" name="dealId" value={id} />
                    <p className="text-ink-700">The code stops working and this record cannot be reopened. You would need to start a new one.</p>
                    <Button type="submit" variant="danger" size="sm">
                      Yes, withdraw it
                    </Button>
                  </form>
                </details>
              </div>
            )}
          </Card>
        )}
        {deal.status === "withdrawn" && <Notice kind="warn">This record was withdrawn before the other party joined, either by the person who started it or because the other person did not recognise the loan.</Notice>}

        <LoanSummary
          me={me}
          amounts={{ operator: current.operator?.amount_pounds, investor: current.investor?.amount_pounds }}
          loan={loanRes.data}
          extensions={extensionsRes.data ?? []}
          now={now}
          progress={p}
          today={today}
          failed={Boolean(loanRes.error || extensionsRes.error)}
        />
        {diffs?.length ? (
          <Notice kind="warn" title="Your two records of the terms do not match">
            They differ on: {diffs.join(", ")}.{" "}
            <a href="#terms" className="underline">
              Compare them
            </a>
          </Notice>
        ) : null}
        {isActive && <LoanParts />}

        <Card flush id="milestones" className="overflow-hidden">
          <div className="px-5 pt-5 sm:px-6 sm:pt-6">
            <SectionTitle aside={<span className="text-sm text-ink-500">{`${p.complete} of ${p.total} confirmed by both`}</span>}>Milestones</SectionTitle>
            <div className="mb-2 h-1.5 overflow-hidden rounded-full bg-ink-100" role="presentation">
              <div className="h-full rounded-full bg-signal-600" style={{ width: `${p.total ? (p.complete / p.total) * 100 : 0}%` }} />
            </div>
          </div>
          <ol className="mt-3 divide-y divide-line border-t border-line" aria-label="Milestones">
            {milestones.map((m) => {
              const mEvents = events.filter((e) => e.milestone_id === m.id);
              const actions = isActive ? availableActions(mEvents, me) : [];
              const status = m.status as MilestoneStatus;
              const rule = status === "both" || status === "evidence" ? "before:bg-signal-600" : status === "disputed" ? "before:bg-rust-600" : status === "delayed" || status === "one_party" ? "before:bg-amber-600" : "before:bg-transparent";
              return (
                <li key={m.id} id={`step-${m.pos}`} className={`relative px-5 py-3.5 before:absolute before:inset-y-0 before:left-0 before:w-[3px] sm:px-6 ${rule}`} data-testid={`milestone-${m.pos}`}>
                  <div className="grid grid-cols-[1.25rem_1fr] items-center gap-x-4 sm:grid-cols-[1.25rem_1fr_auto_auto] sm:gap-x-5">
                    <span className="text-sm font-semibold text-ink-500 num">{m.pos}</span>
                    <p className="font-semibold text-ink-900">{m.title}</p>
                    <span className="max-sm:hidden">
                      <TwoKeys operator={m.operator_position} investor={m.investor_position} />
                    </span>
                    <span className="max-sm:col-start-2 max-sm:row-start-2 max-sm:mt-1 sm:min-w-[9.5rem] sm:text-right">
                      <StatusPill status={status} />
                    </span>
                  </div>
                  <div className="ml-[2.25rem] mt-1 flex flex-wrap items-center gap-x-5 gap-y-1">
                    {/* On a phone "Confirmed by both parties" already says this. */}
                    {status !== "pending" && (
                      <span className={cx("flex flex-wrap gap-x-5 gap-y-1", isComplete(status) && "max-sm:hidden")}>
                        <KeyState who="You" position={me === "operator" ? m.operator_position : m.investor_position} />
                        <KeyState who={theirName} position={me === "operator" ? m.investor_position : m.operator_position} />
                      </span>
                    )}
                    {actions.length > 0 && (
                      <details className={cx("fold text-sm open:ml-0 open:basis-full sm:ml-auto", now.pos !== m.pos && "[&>summary]:font-medium [&>summary]:text-ink-600")}>
                        <summary className={now.pos === m.pos ? "rounded-lg px-3 ring-1 ring-inset ring-ink-200 hover:bg-paper" : undefined}>Update this milestone</summary>
                        <MilestoneActionForm dealId={id} milestoneId={m.id} title={m.title} actions={actions} warning={outOfOrderWarning(milestones, m.pos, me)} />
                      </details>
                    )}
                  </div>
                  {status !== "pending" && status !== "both" && <p className="ml-[2.25rem] mt-1 text-[0.8125rem] text-ink-600">{STATUS_LABELS[status].help}</p>}
                </li>
              );
            })}
          </ol>
        </Card>

        {reported === "1" && <Notice title="Reported">Our staff will look at it. We will tell you in your notifications when they have.</Notice>}
        {reported === "0" && <Notice kind="warn">Your report was not sent. Say what is wrong in 5 to 1,000 characters.</Notice>}
        {isActive && <Repayment supabase={supabase} dealId={id} me={me} />}
        <Card id="terms">
          <SectionTitle aside={diffs && (diffs.length ? <TonePill tone="rust">Terms differ</TonePill> : <TonePill tone="signal">Both recorded the same terms</TonePill>)}>Terms</SectionTitle>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            {([me, them] as const).map((party) => {
              const t = current[party];
              return (
                <div key={party} className="rounded-lg border border-line bg-paper p-4">
                  <dt className="text-[0.8125rem] font-semibold text-ink-500">{party === me ? "Your record" : `${theirName}'s record`}</dt>
                  <dd className="mt-1 text-ink-900">{t ? `${describeTerms(t)}, starting ${formatDate(t.start_on)}` : "Not recorded yet"}</dd>
                </div>
              );
            })}
          </dl>
          {diffs?.length ? <p className="mt-3 text-sm text-rust-700">The two records differ on: {diffs.join(", ")}. Talk it through, then whoever made a mistake corrects their own record below.</p> : null}
          {isActive && (
            <details className="fold mt-3 text-sm">
              <summary>Correct your record of the terms</summary>
              <div className="mt-3">
                <TermsCorrectionForm
                  dealId={id}
                  defaults={current[me] ? { amount: String(current[me]!.amount_pounds), rate: String(Number(current[me]!.rate_pct)), termMonths: String(current[me]!.term_months), startOn: current[me]!.start_on } : {}}
                />
              </div>
            </details>
          )}
        </Card>
        {isActive && (
          <>
            <Security supabase={supabase} dealId={id} me={me} theirName={theirName} />
            <ProgressUpdates supabase={supabase} dealId={id} me={me} />
            <LoanReviews supabase={supabase} dealId={id} me={me} theirName={theirName} />
          </>
        )}

        <Card id="history">
          <SectionTitle>History</SectionTitle>
          <p className="mb-3 text-xs text-ink-500">Neither of you, nor our staff, can edit or delete anything in this history. Earlier names go only when that person closes their account. Our staff can see loan records and their history to help with disputes. They see a message only if one of you reports it.</p>
          {isActive && (
            <p className="mb-3 text-sm">
              <Link href={`/app/help?loan=${id}`} className="underline underline-offset-4">
                Ask our staff for help with this loan
              </Link>
            </p>
          )}
          {events.length || terms.length || names.length ? (
            <ol className="grid gap-3 text-sm" aria-label="History">
              {[
                ...events.map((e) => ({
                  at: e.created_at,
                  key: `e${e.id}`,
                  text: `${who(e.party)} ${EVENT_LABELS[e.kind]}: ${titleById.get(e.milestone_id) ?? "milestone"}`,
                  note: e.note,
                })),
                ...terms.map((t) => ({ at: t.created_at, key: `t${t.id}`, text: `${who(t.party)} recorded terms: ${describeTerms(t)}, starting ${formatDate(t.start_on)}`, note: null })),
                ...names.map((n, i) => ({ at: n.changed_at, key: `n${i}`, text: `${n.party === me ? "You" : `The ${PARTY_LABELS[them].toLowerCase()}`} changed the name on ${n.party === me ? "your" : "their"} account from ${n.old_name} to ${n.new_name}`, note: null })),
              ]
                .sort((a, b) => b.at.localeCompare(a.at) || b.key.localeCompare(a.key))
                .map((h) => (
                  <li key={h.key} className="relative border-l border-ink-200 pb-1 pl-4 before:absolute before:-left-[4.5px] before:top-1.5 before:h-2 before:w-2 before:rounded-full before:bg-ink-300">
                    <p className="text-ink-900">{h.text}</p>
                    {h.note && <p className="mt-0.5 whitespace-pre-line text-ink-700">“{h.note}”</p>}
                    <p className="mt-0.5 text-xs text-ink-500">{formatDateTime(h.at)}</p>
                  </li>
                ))}
            </ol>
          ) : (
            <p className="text-sm text-ink-500">Nothing recorded yet.</p>
          )}
        </Card>
        <p className="text-xs text-ink-500">
          Confirmations are what the two parties say. We do not check them against bank records or legal documents, and they are not a credit check or a guarantee. Capital lent is at risk and agreed interest is not guaranteed to be paid. Get independent legal and financial advice.
        </p>
      </div>
    </>
  );
}

export default function DealPage(props: PageProps<"/app/deals/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content {...props} />
    </Suspense>
  );
}
