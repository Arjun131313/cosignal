import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { MilestoneStatus } from "@/lib/database.types";
import { formatDate, formatDateTime } from "@/lib/format";
import { EVENT_LABELS, PARTY_LABELS, STATUS_LABELS, availableActions, currentTerms, describeTerms, otherParty, progress, termsDifferences } from "@/lib/milestones";
import { requireMember } from "@/lib/session";
import { KeyState, RECORD_ONLY_NOTE, StatusPill, TonePill } from "@/components/deal-ui";
import { Button, Card, Notice, PageHeader, PageSkeleton, SectionTitle, buttonClass } from "@/components/ui";
import { withdrawInviteAction } from "../actions";
import { MilestoneActionForm, TermsCorrectionForm } from "../forms";

export const metadata: Metadata = { title: "Loan record" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function Content({ params }: { params: PageProps<"/app/deals/[id]">["params"] }) {
  const { id } = await params;
  const { supabase } = await requireMember(`/app/deals/${encodeURIComponent(id)}`);
  if (!UUID.test(id)) notFound();
  const { data: deal } = await supabase.from("my_deals").select("*").eq("id", id).maybeSingle();
  if (!deal) notFound();

  const [termsRes, statesRes, eventsRes, messagesRes] = await Promise.all([
    supabase.from("deal_terms").select("*").eq("deal_id", id).order("id"),
    supabase.rpc("deal_milestone_states", { p_deal_id: id }),
    supabase.from("milestone_events").select("*").eq("deal_id", id).order("id"),
    deal.status === "active" ? supabase.from("deal_messages").select("id", { count: "exact", head: true }).eq("deal_id", id) : Promise.resolve({ count: 0 }),
  ]);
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
  const isActive = deal.status === "active";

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
      <div className="grid gap-5">
        <Notice>{RECORD_ONLY_NOTE}</Notice>

        {deal.status === "invited" && (
          <Card>
            <SectionTitle>Waiting for the other party</SectionTitle>
            <p className="text-sm text-ink-700">
              {deal.is_creator
                ? `Send the code you were given to the ${PARTY_LABELS[them].toLowerCase()}. It expires on ${formatDate(deal.invite_expires_at)}. Milestones can be confirmed once they join.`
                : "The other party has not finished joining yet."}
            </p>
            {deal.is_creator && (
              <form action={withdrawInviteAction} className="mt-3">
                <input type="hidden" name="dealId" value={id} />
                <Button type="submit" variant="danger" size="sm">
                  Withdraw this record
                </Button>
              </form>
            )}
          </Card>
        )}
        {deal.status === "withdrawn" && <Notice kind="warn">This record was withdrawn before the other party joined.</Notice>}

        <Card>
          <SectionTitle aside={diffs && (diffs.length ? <TonePill tone="rust">Terms differ</TonePill> : <TonePill tone="signal">Both recorded the same terms</TonePill>)}>Terms</SectionTitle>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            {([me, them] as const).map((party) => {
              const t = current[party];
              return (
                <div key={party} className="rounded-xl bg-paper p-3">
                  <dt className="font-medium">{party === me ? "Your record" : `${theirName}'s record`}</dt>
                  <dd className="mt-1 text-ink-700">{t ? `${describeTerms(t)}, starting ${formatDate(t.start_on)}` : "Not recorded yet"}</dd>
                </div>
              );
            })}
          </dl>
          {diffs?.length ? <p className="mt-3 text-sm text-rust-700">The two records differ on: {diffs.join(", ")}. Talk it through, then whoever made a mistake corrects their own record below.</p> : null}
          {isActive && (
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer text-ink-700 underline">Correct your record of the terms</summary>
              <div className="mt-3">
                <TermsCorrectionForm
                  dealId={id}
                  defaults={current[me] ? { amount: String(current[me]!.amount_pounds), rate: String(Number(current[me]!.rate_pct)), termMonths: String(current[me]!.term_months), startOn: current[me]!.start_on } : {}}
                />
              </div>
            </details>
          )}
        </Card>

        <Card>
          <SectionTitle aside={<span className="text-xs text-ink-500">{`${p.complete} of ${p.total} confirmed by both`}</span>}>Milestones</SectionTitle>
          <ol className="grid gap-3" aria-label="Milestones">
            {milestones.map((m) => {
              const mEvents = events.filter((e) => e.milestone_id === m.id);
              const actions = isActive ? availableActions(mEvents, me) : [];
              return (
                <li key={m.id} className="rounded-xl border border-line p-3" data-testid={`milestone-${m.pos}`}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="font-medium">
                      <span className="mr-2 text-ink-400">{m.pos}.</span>
                      {m.title}
                    </p>
                    <StatusPill status={m.status as MilestoneStatus} />
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-4">
                    <KeyState who="You" position={me === "operator" ? m.operator_position : m.investor_position} />
                    <KeyState who={theirName} position={me === "operator" ? m.investor_position : m.operator_position} />
                  </div>
                  {m.status !== "pending" && <p className="mt-1 text-xs text-ink-500">{STATUS_LABELS[m.status as MilestoneStatus].help}</p>}
                  {actions.length > 0 && (
                    <details className="mt-2 text-sm">
                      <summary className="cursor-pointer text-ink-700 underline">Update this milestone</summary>
                      <MilestoneActionForm dealId={id} milestoneId={m.id} title={m.title} actions={actions} />
                    </details>
                  )}
                </li>
              );
            })}
          </ol>
        </Card>

        <Card>
          <SectionTitle>History</SectionTitle>
          <p className="mb-3 text-xs text-ink-500">Neither of you, nor our staff, can edit or delete anything in this history. Our staff can see loan records and their history to help with disputes, but not your messages.</p>
          {events.length || terms.length ? (
            <ol className="grid gap-2 text-sm" aria-label="History">
              {[
                ...events.map((e) => ({
                  at: e.created_at,
                  key: `e${e.id}`,
                  text: `${who(e.party)} ${EVENT_LABELS[e.kind]}: ${titleById.get(e.milestone_id) ?? "milestone"}`,
                  note: e.note,
                })),
                ...terms.map((t) => ({ at: t.created_at, key: `t${t.id}`, text: `${who(t.party)} recorded terms: ${describeTerms(t)}, starting ${formatDate(t.start_on)}`, note: null })),
              ]
                .sort((a, b) => b.at.localeCompare(a.at) || b.key.localeCompare(a.key))
                .map((h) => (
                  <li key={h.key} className="border-l-2 border-line pl-3">
                    <p>{h.text}</p>
                    {h.note && <p className="whitespace-pre-line text-ink-700">“{h.note}”</p>}
                    <p className="text-xs text-ink-500">{formatDateTime(h.at)}</p>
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
      <Content params={props.params} />
    </Suspense>
  );
}
