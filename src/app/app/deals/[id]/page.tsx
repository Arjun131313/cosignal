import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { MilestoneStatus } from "@/lib/database.types";
import { formatDate, formatDateTime } from "@/lib/format";
import { EVENT_LABELS, PARTY_LABELS, STANDARD_MILESTONES, STATUS_LABELS, availableActions, currentTerms, describeTerms, isComplete, openQuestion, otherParty, outOfOrderWarning, progress, repaymentProblem, repaymentUnsupported, UNSUPPORTED_REPAYMENT, termsChanges, termsDifferences } from "@/lib/milestones";
import { MEMBER_INTEGRITY_NOTICE } from "@/lib/integrity";
import { requireMember } from "@/lib/session";
import { Parts } from "@/components/tabs";
import { KeyState, StatusPill, TonePill, TwoKeys } from "@/components/deal-ui";
import { Button, Card, Notice, PageHeader, PageSkeleton, SectionTitle, buttonClass } from "@/components/ui";
import { loanNow, stepGroups } from "@/lib/loan-summary";
import { withdrawInviteAction } from "../actions";
import { Repayment } from "./repayment";
import { Security } from "./security";
import { LoanSummary } from "./summary";
import { LoanReviews, ProgressUpdates } from "./updates";
import { ConfirmStepForm, MilestoneActionForm, NewCodeForm, StepMessages, SameTermsForm, TermsCorrectionForm } from "../forms";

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

  const unsupported = repaymentUnsupported(milestones as { pos: number; title: string; status: MilestoneStatus }[]);

  const row = (m: (typeof milestones)[number], first = false) => {
    const mEvents = events.filter((e) => e.milestone_id === m.id);
    const problem = isActive ? repaymentProblem(milestones as (typeof m & { status: MilestoneStatus })[], m.pos, mEvents, me) : null;
    const question = openQuestion(mEvents);
    const actions = isActive ? availableActions(mEvents, me).filter((a) => !(problem && a.kind === "confirm")) : [];
    const status = m.status as MilestoneStatus;
    const warning = outOfOrderWarning(milestones, m.pos, me);
    const quick = first && actions.some((a) => a.kind === "confirm");
    const form = <MilestoneActionForm dealId={id} milestoneId={m.id} title={m.title} actions={actions} warning={warning} />;
    return (
      <li key={m.id} id={`step-${m.pos}`} className="scroll-mt-24 px-5 py-4 sm:px-6" data-testid={`milestone-${m.pos}`}>
        <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1.5">
          <p className="font-semibold text-ink-900">{m.title}</p>
          <span className="flex items-center gap-3">
            <TwoKeys operator={m.operator_position} investor={m.investor_position} />
            <StatusPill status={status} />
          </span>
        </div>
        {status !== "pending" && !isComplete(status) && (
          <p className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1">
            <KeyState who="You" position={me === "operator" ? m.operator_position : m.investor_position} />
            <KeyState who={theirName} position={me === "operator" ? m.investor_position : m.operator_position} />
          </p>
        )}
        {status !== "pending" && status !== "both" && !(first && status === "one_party") && <p className="mt-1 text-sm text-ink-600">{STATUS_LABELS[status].help}</p>}
        {question && (
          <p className="mt-2 rounded-lg bg-amber-100 px-3 py-2 text-sm text-amber-700">
            <span className="font-semibold">{question.party === me ? "You asked for more evidence" : `${theirName} needs more evidence`}:</span> <span className="whitespace-pre-line">{question.note}</span>
            {question.party !== me && " Answer with “Describe evidence” below. Do not paste the document itself."}
          </p>
        )}
        {problem && <p className="mt-2 rounded-lg bg-amber-100 px-3 py-2 text-sm text-amber-700">{problem}</p>}
        {unsupported && m.title === STANDARD_MILESTONES[8] && <p className="mt-2 rounded-lg bg-amber-100 px-3 py-2 text-sm text-amber-700">{UNSUPPORTED_REPAYMENT}</p>}
        {actions.length > 0 &&
          (
            <>
              {quick && <ConfirmStepForm dealId={id} milestoneId={m.id} title={m.title} warning={warning} />}
              <details className="fold mt-1 text-sm [&>summary]:font-medium [&>summary]:text-ink-600">
                <summary>{quick ? (actions.some((a) => a.kind === "more_evidence") ? "Dispute it, ask for more evidence or report a delay" : "Dispute it, report a delay or add a note") : "Update this step"}</summary>
                {form}
              </details>
            </>
          )}
      </li>
    );
  };
  const groups = stepGroups(milestones, now);
  const requests = extensionsRes.data ?? [];
  // The reviews card shows once both have confirmed the repayment, and stays if that step is disputed later.
  const repaid = milestones.some((m) => m.title === STANDARD_MILESTONES[8] && isComplete(m.status as MilestoneStatus));
  const asksForTime = me === "investor" && isActive ? requests.find((x) => !x.answer) : undefined;

  const overview = (
    <div className="grid gap-5">
      {asksForTime && (
        <Notice title={`${theirName} asks for more time to repay`}>
          They would like until {formatDate(asksForTime.new_due_on)}.{" "}
          <a href="#repayment" className="font-semibold underline">
            Read why, and answer
          </a>
        </Notice>
      )}
      <StepMessages>
      <Card flush id="milestones" className="overflow-hidden">
        {groups.next ? (
          <>
            <div className="bg-ink-900 px-5 py-3 text-white sm:px-6">
              <h2 className="font-semibold">{now.kind === "key" ? now.label : `Next: step ${now.pos} of ${milestones.length}`}</h2>
              <p className="text-sm text-white/85">{now.kind === "key" ? `${theirName} says this has happened. Do you agree?` : now.note === "Neither of you has confirmed this yet" ? "Has this happened? If not, there is nothing to do here yet." : now.note}</p>
            </div>
            <ol aria-label="Next step">{row(groups.next, true)}</ol>
          </>
        ) : (
          <div className="px-5 py-4 sm:px-6">
            <h2 className="font-semibold text-ink-900">{now.kind === "wait" ? `${now.label}: ${now.title}` : now.title}</h2>
            <p className="mt-0.5 text-sm text-ink-600">{now.note}</p>
          </div>
        )}
        {groups.trouble.length > 0 && (
          <div className="border-t border-line">
            <h3 className="bg-rust-50 px-5 py-2 text-sm font-semibold text-rust-700 sm:px-6">Disputed or delayed</h3>
            <ol className="divide-y divide-line" aria-label="Disputed or delayed steps">
              {groups.trouble.map((m) => row(m))}
            </ol>
          </div>
        )}
        {groups.waiting.length > 0 && (
          <div className="border-t border-line">
            <h3 className="bg-paper px-5 py-2 text-sm font-semibold text-ink-700 sm:px-6">Confirmed by one side so far</h3>
            <ol className="divide-y divide-line" aria-label="Steps confirmed by one side">
              {groups.waiting.map((m) => row(m))}
            </ol>
          </div>
        )}
        {(
          [
            ["later", groups.later, `${groups.later.length} later ${groups.later.length === 1 ? "step" : "steps"}`],
            ["done", groups.done, `${groups.done.length} finished ${groups.done.length === 1 ? "step" : "steps"}`],
          ] as const
        ).map(
          ([key, list, title]) =>
            list.length > 0 && (
              <details key={key} className="fold border-t border-line [&>summary]:px-5 [&>summary]:py-3 sm:[&>summary]:px-6" data-testid={`steps-${key}`}>
                <summary>{title}</summary>
                <ol className="divide-y divide-line border-t border-line" aria-label={key === "later" ? "Later steps" : "Finished steps"}>
                  {list.map((m) => row(m))}
                </ol>
              </details>
            ),
        )}
      </Card>
      </StepMessages>
      {isActive && <LoanReviews repaid={repaid} supabase={supabase} dealId={id} me={me} theirName={theirName} />}
      <p className="text-sm text-ink-600">
        Confirmations are what the two of you say. We do not check them against bank records or legal documents, and they are not a credit check or a guarantee. Capital lent is at risk and agreed interest is not guaranteed to be paid. Get independent legal and financial advice.
        {isActive && (
          <>
            {" "}
            <Link href={`/app/help?loan=${id}`} className="underline underline-offset-4">
              Ask our staff for help with this loan
            </Link>
          </>
        )}
      </p>
    </div>
  );

  const changed = termsChanges(terms);
  // Their change is newer than anything I recorded, so it is waiting for me.
  const theirs = current[them];
  const toAgree = isActive && diffs?.length && theirs && current[me] && theirs.id > current[me]!.id ? theirs : null;
  const termsCard = (
        <Card>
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
          {toAgree && (
            <div className="mt-3 rounded-lg border border-line p-4 text-sm">
              <p className="font-semibold text-ink-900">{theirName} changed their record after yours</p>
              <p className="mt-1 text-ink-700">If their new record is what you agreed, record the same terms. If it is not, talk to them first. Neither changes your loan agreement.</p>
              <SameTermsForm dealId={id} terms={{ amount: String(toAgree.amount_pounds), rate: String(Number(toAgree.rate_pct)), termMonths: String(toAgree.term_months), startOn: toAgree.start_on }} words={`${describeTerms(toAgree)}, starting ${formatDate(toAgree.start_on)}`} />
            </div>
          )}
          {!toAgree && diffs?.length && current[me] && theirs && changed[0]?.party === me ? <p className="mt-3 text-sm text-ink-700">Waiting for {theirName} to record the same terms.</p> : null}
          {changed.length > 0 && (
            <section aria-labelledby="terms-changes" className="mt-5 border-t border-line pt-4 text-sm">
              <h3 id="terms-changes" className="font-semibold text-ink-900">
                Changes to the terms
              </h3>
              <ol className="mt-3 grid gap-5" aria-label="Changes to the terms">
                {changed.map((c) => (
                  <li key={c.id}>
                    <p className="text-ink-900">
                      <span className="font-semibold">{who(c.party)}</span> changed {c.party === me ? "your" : "their"} record on {formatDateTime(c.at)}
                    </p>
                    {c.changes.length ? (
                      <dl className="mt-1 grid gap-1">
                        {c.changes.map((x) => (
                          <div key={x.what} className="flex flex-wrap gap-x-2">
                            <dt className="text-ink-500">{x.what}:</dt>
                            <dd>
                              {x.from} to <span className="font-semibold">{x.to}</span> <span className="text-ink-500">({x.difference})</span>
                            </dd>
                          </div>
                        ))}
                      </dl>
                    ) : (
                      <p className="mt-1 text-ink-700">Recorded the same terms again.</p>
                    )}
                    <p className="mt-1 text-ink-700">{c.reason ? `Reason: ${c.reason}` : "No reason was given."}</p>
                  </li>
                ))}
              </ol>
            </section>
          )}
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
  );

  const historyCard = (
        <Card>
          <SectionTitle>History</SectionTitle>
          <p className="mb-3 text-xs text-ink-500">Neither of you, nor our staff, can edit or delete anything in this history. Earlier names go only when that person closes their account. Our staff can see loan records and their history to help with disputes. They see a message only if one of you reports it.</p>
          {events.length || terms.length || names.length ? (
            <ol className="grid gap-3 text-sm" aria-label="History">
              {[
                ...events.map((e) => ({
                  at: e.created_at,
                  key: `e${e.id}`,
                  text: `${who(e.party)} ${EVENT_LABELS[e.kind]}: ${titleById.get(e.milestone_id) ?? "step"}`,
                  note: e.note,
                })),
                ...terms.map((t) => ({ at: t.created_at, key: `t${t.id}`, text: `${who(t.party)} recorded terms: ${describeTerms(t)}, starting ${formatDate(t.start_on)}`, note: t.reason })),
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
  );

  return (
    <>
      <PageHeader
        title={deal.title}
        sub={deal.counterparty_name ? `With ${deal.counterparty_name}. You are the ${PARTY_LABELS[me].toLowerCase()}.` : `You are the ${PARTY_LABELS[me].toLowerCase()}.`}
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
                ? `Send the invitation you were given to the ${PARTY_LABELS[them].toLowerCase()}. It expires on ${formatDate(deal.invite_expires_at)}. You can confirm steps together once they join. If it went to the wrong person, or they signed up with a mistyped email address, withdraw this record and start a new one.`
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
          everDisputed={events.some((e) => e.kind === "dispute")}
          me={me}
          amounts={{ operator: current.operator?.amount_pounds, investor: current.investor?.amount_pounds }}
          loan={loanRes.data}
          extensions={requests}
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
        {reported === "1" && <Notice title="Reported">Our staff will look at it. We will tell you in your notifications when they have.</Notice>}
        {reported === "0" && <Notice kind="warn">Your report was not sent. Say what is wrong in 5 to 1,000 characters.</Notice>}
        {isActive ? (
          <Parts
            label="Parts of this loan"
            parts={[
              { id: "overview", label: "Overview", holds: ["milestones", "reviews", ...milestones.map((m) => `step-${m.pos}`)], content: overview },
              { id: "repayment", label: "Repayment", content: <Repayment supabase={supabase} dealId={id} me={me} /> },
              {
                id: "terms",
                label: "Terms",
                holds: ["security"],
                content: (
                  <div className="grid gap-5">
                    {termsCard}
                    <Security supabase={supabase} dealId={id} me={me} theirName={theirName} />
                  </div>
                ),
              },
              { id: "updates", label: "Updates", content: <ProgressUpdates supabase={supabase} dealId={id} me={me} /> },
              { id: "history", label: "History", content: historyCard },
            ]}
          />
        ) : (
          <>
            {overview}
            {termsCard}
            {historyCard}
          </>
        )}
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
