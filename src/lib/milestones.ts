import type { DealParty, DealTermsRow, MilestoneEventKind, MilestoneEventRow, MilestoneStateRow, MilestoneStatus } from "./database.types";
import { formatDate, formatPounds } from "./format";

/**
 * Two keys for every fact. These rules mirror public.milestone_status() in
 * supabase/migrations/20261218000001_stage2_deals.sql. The database is the
 * source of truth (it enforces the rules on every write); this copy lets the
 * app explain a status and is unit tested against the same scenarios.
 */

export const STANDARD_MILESTONES = [
  "Introduction completed",
  "Independent due diligence completed",
  "Loan terms privately agreed",
  "External legal agreements signed",
  "Funds transferred independently",
  "Property project started",
  "Building works milestones reached",
  "Property project completed",
  "Capital and interest repaid",
  "Reviews exchanged",
] as const;

/** What staff leave in place of a reported message. Same words as removed_message_text() in the database. */
export const REMOVED_MESSAGE = "Our staff removed this message after a report.";

type EventLike = Pick<MilestoneEventRow, "id" | "party" | "kind">;

/** A party's current position: their latest confirm or dispute. */
export function partyPosition(events: readonly EventLike[], party: DealParty): "confirm" | "dispute" | null {
  let latest: EventLike | null = null;
  for (const e of events) {
    if (e.party === party && (e.kind === "confirm" || e.kind === "dispute") && (!latest || e.id > latest.id)) latest = e;
  }
  return latest ? (latest.kind as "confirm" | "dispute") : null;
}

export function milestoneStatus(events: readonly EventLike[]): MilestoneStatus {
  const op = partyPosition(events, "operator");
  const inv = partyPosition(events, "investor");
  const cancelledBy = (p: DealParty) => events.some((e) => e.kind === "cancel" && e.party === p);
  if (cancelledBy("operator") && cancelledBy("investor")) return "cancelled";
  if (op === "dispute" || inv === "dispute") return "disputed";
  if (op === "confirm" && inv === "confirm") return events.some((e) => e.kind === "evidence") ? "evidence" : "both";
  if (events.some((e) => e.kind === "delay")) return "delayed";
  if (op === "confirm" || inv === "confirm") return "one_party";
  return "pending";
}

export function isComplete(status: MilestoneStatus): boolean {
  return status === "both" || status === "evidence";
}

export type Tone = "signal" | "amber" | "rust" | "neutral";

/** Plain-English labels. Signal green is reserved for facts both parties confirmed. */
export const STATUS_LABELS: Record<MilestoneStatus, { label: string; tone: Tone; help: string }> = {
  pending: { label: "Pending", tone: "neutral", help: "Neither side has confirmed this yet." },
  one_party: { label: "Confirmed by one party", tone: "amber", help: "One side has confirmed. It counts only when both do." },
  both: { label: "Confirmed by both parties", tone: "signal", help: "Both sides have confirmed this happened." },
  evidence: { label: "Confirmed by both; evidence described", tone: "signal", help: "Both sides confirmed, and evidence held outside this site has been described. We have not seen or checked it." },
  delayed: { label: "Delayed", tone: "amber", help: "A party has reported a delay. The report stays in the history for good." },
  disputed: { label: "Disputed", tone: "rust", help: "The two sides do not agree. The history shows who said what, and when." },
  cancelled: { label: "Cancelled", tone: "neutral", help: "Both sides agreed this step does not apply." },
};

/** The latest question about evidence that the other side has not answered yet. */
export function openQuestion<E extends EventLike>(events: readonly E[]): E | null {
  const last = [...events].filter((e) => e.kind === "more_evidence").sort((a, b) => b.id - a.id)[0];
  return last && !events.some((e) => e.id > last.id && (e.party !== last.party || e.kind === "confirm" || e.kind === "dispute")) ? last : null;
}

export const EVENT_LABELS: Record<MilestoneEventKind, string> = {
  confirm: "confirmed",
  dispute: "disputed",
  delay: "reported a delay",
  evidence: "described evidence",
  cancel: "asked to cancel",
  seen: "noted, without agreeing yet",
  more_evidence: "asked for more evidence",
};

export type ActionChoice = { kind: MilestoneEventKind; label: string; needsNote: boolean };

/**
 * Which buttons to offer a party on a milestone. The database rejects
 * anything else; this just avoids offering actions that would fail.
 */
export function availableActions(events: readonly EventLike[], me: DealParty): ActionChoice[] {
  const status = milestoneStatus(events);
  if (status === "cancelled") return [];
  const mine = partyPosition(events, me);
  const actions: ActionChoice[] = [];
  if (mine !== "confirm") actions.push({ kind: "confirm", label: mine === "dispute" ? "Confirm instead" : "Confirm", needsNote: false });
  if (mine !== "dispute") actions.push({ kind: "dispute", label: "Dispute", needsNote: true });
  // Answers to the other side's confirmation. Neither is a key.
  if (mine === null && partyPosition(events, otherParty(me)) === "confirm") {
    const theirs = Math.max(...events.filter((e) => e.party !== me).map((e) => e.id));
    const said = (kind: MilestoneEventKind) => events.some((e) => e.party === me && e.kind === kind && e.id > theirs);
    if (!said("more_evidence")) actions.push({ kind: "more_evidence", label: "I need more evidence", needsNote: true });
    if (!said("seen")) actions.push({ kind: "seen", label: "I have seen this, not agreed yet", needsNote: false });
  }
  if (!isComplete(status)) actions.push({ kind: "delay", label: "Report a delay", needsNote: true });
  actions.push({ kind: "evidence", label: "Describe evidence", needsNote: true });
  const iCancelled = events.some((e) => e.kind === "cancel" && e.party === me);
  if (!isComplete(status) && !iCancelled) actions.push({ kind: "cancel", label: "Propose cancelling", needsNote: true });
  return actions;
}

export const PARTY_LABELS: Record<DealParty, string> = { operator: "Operator", investor: "Investor" };

export function otherParty(p: DealParty): DealParty {
  return p === "operator" ? "investor" : "operator";
}

type Terms = Pick<DealTermsRow, "id" | "party" | "amount_pounds" | "rate_pct" | "term_months" | "start_on">;

/** Latest terms each side recorded. */
export function currentTerms(rows: readonly Terms[]): Partial<Record<DealParty, Terms>> {
  const out: Partial<Record<DealParty, Terms>> = {};
  for (const r of rows) {
    const cur = out[r.party];
    if (!cur || r.id > cur.id) out[r.party] = r;
  }
  return out;
}

/** Field-by-field comparison of the two sides' latest terms. Null until both have recorded terms. */
export function termsDifferences(rows: readonly Terms[]): string[] | null {
  const { operator, investor } = currentTerms(rows);
  if (!operator || !investor) return null;
  const diffs: string[] = [];
  if (operator.amount_pounds !== investor.amount_pounds) diffs.push("amount");
  if (Number(operator.rate_pct) !== Number(investor.rate_pct)) diffs.push("interest rate");
  if (operator.term_months !== investor.term_months) diffs.push("term");
  if (operator.start_on !== investor.start_on) diffs.push("start date");
  return diffs;
}

export type TermsChange = { id: number; party: DealParty; at: string; reason: string | null; changes: { what: string; from: string; to: string; difference: string | null }[] };

const signed = (n: number, words: (n: number) => string) => `${n > 0 ? "up" : "down"} ${words(Math.abs(n))}`;

/** Each time a side changed its own record of the terms: what it was, what it is and the difference. Newest first. */
export function termsChanges(rows: readonly (Terms & { created_at: string; reason: string | null })[]): TermsChange[] {
  const last: Partial<Record<DealParty, Terms>> = {};
  const out: TermsChange[] = [];
  for (const r of [...rows].sort((a, b) => a.id - b.id)) {
    const was = last[r.party];
    last[r.party] = r;
    if (!was) continue;
    const changes: TermsChange["changes"] = [];
    const months = (n: number) => `${n} ${n === 1 ? "month" : "months"}`;
    if (was.amount_pounds !== r.amount_pounds) changes.push({ what: "Amount", from: formatPounds(was.amount_pounds), to: formatPounds(r.amount_pounds), difference: signed(r.amount_pounds - was.amount_pounds, formatPounds) });
    const [a, b] = [Number(was.rate_pct), Number(r.rate_pct)];
    if (a !== b) changes.push({ what: "Interest rate agreed", from: `${a}% a year`, to: `${b}% a year`, difference: signed(b - a, (n) => `${Number(n.toFixed(2))} percentage points`) });
    if (was.term_months !== r.term_months) changes.push({ what: "Term", from: months(was.term_months), to: months(r.term_months), difference: signed(r.term_months - was.term_months, months) });
    if (was.start_on !== r.start_on) {
      const days = Math.round((Date.parse(r.start_on) - Date.parse(was.start_on)) / 86_400_000);
      changes.push({ what: "Start date", from: formatDate(was.start_on), to: formatDate(r.start_on), difference: `${Math.abs(days)} ${Math.abs(days) === 1 ? "day" : "days"} ${days > 0 ? "later" : "earlier"}` });
    }
    out.push({ id: r.id, party: r.party, at: r.created_at, reason: r.reason, changes });
  }
  return out.reverse();
}

export function describeTerms(t: Pick<Terms, "amount_pounds" | "rate_pct" | "term_months">): string {
  const months = t.term_months === 1 ? "1 month" : `${t.term_months} months`;
  return `${formatPounds(t.amount_pounds)} over ${months}, interest agreed at ${Number(t.rate_pct)}% a year`;
}

/** The steps of each loan, from one list covering all of them. */
export function statesByDeal(deals: readonly { id: string }[], rows: readonly MilestoneStateRow[]): Map<string, MilestoneStateRow[]> {
  const out = new Map<string, MilestoneStateRow[]>(deals.map((d) => [d.id, []]));
  for (const r of rows) out.get(r.deal_id)?.push(r);
  return out;
}

/**
 * A caution for someone about to confirm a step while earlier ones are still
 * open on their own side. It never blocks: loans do not always run in order.
 */
export function outOfOrderWarning(steps: readonly Pick<MilestoneStateRow, "pos" | "title" | "status" | "operator_position" | "investor_position">[], pos: number, me: DealParty): string | null {
  const open = steps.filter((s) => s.pos < pos && s.status !== "cancelled" && (me === "operator" ? s.operator_position : s.investor_position) !== "confirm");
  if (!open.length) return null;
  const which =
    open.length === 1
      ? `step ${open[0].pos}, “${open[0].title}”`
      : `steps ${open.slice(0, -1).map((s) => s.pos).join(", ")} and ${open[open.length - 1].pos}`;
  return `You have not confirmed ${which}. Check this is the step you mean. You can still confirm it.`;
}

type StepLike = Pick<MilestoneStateRow, "pos" | "title" | "status">;

const isFundsStep = (title: string) => /^funds (transferred|sent)/i.test(title);
const isRepaidStep = (title: string) => /repaid$/i.test(title);

/**
 * Why this side cannot confirm the repayment yet, or null. Money steps have a
 * fixed order: a loan cannot be repaid before both sides say it was paid over.
 * Building steps do not hold a repayment up, because a loan can be repaid
 * early. A side that has described its evidence may still confirm, for loans
 * repaid before they were recorded here; see repaymentUnsupported.
 */
export function repaymentProblem(steps: readonly StepLike[], pos: number, events: readonly EventLike[], me: DealParty): string | null {
  const step = steps.find((s) => s.pos === pos);
  if (!step || !isRepaidStep(step.title)) return null;
  const funds = steps.find((s) => isFundsStep(s.title));
  if (!funds || isComplete(funds.status)) return null;
  if (events.some((e) => e.party === me && e.kind === "evidence")) return null;
  return `You cannot both confirm a repayment while step ${funds.pos}, “${funds.title}”, is not confirmed by both sides. Confirm that step first. If you cannot, describe the evidence you hold for the repayment, then confirm it.`;
}

/** True when both sides say the loan was repaid but not that it was ever paid over. Such a repayment never counts. */
export function repaymentUnsupported(steps: readonly StepLike[]): boolean {
  const funds = steps.find((s) => isFundsStep(s.title));
  const repaid = steps.find((s) => isRepaidStep(s.title));
  return !!funds && !!repaid && isComplete(repaid.status) && !isComplete(funds.status);
}

export const UNSUPPORTED_REPAYMENT = "Both sides say the loan was repaid, but not that the money was ever transferred. It is kept as an exception and does not count as a confirmed repayment.";

export type ProgressSummary = { complete: number; total: number; disputed: number; delayed: number };

export function progress(statuses: readonly MilestoneStatus[]): ProgressSummary {
  const live = statuses.filter((s) => s !== "cancelled");
  return {
    complete: live.filter(isComplete).length,
    total: live.length,
    disputed: live.filter((s) => s === "disputed").length,
    delayed: live.filter((s) => s === "delayed").length,
  };
}

/** Invite codes are 16 hex characters shown as XXXX-XXXX-XXXX-XXXX. Accepts any spacing or case. */
export function normaliseInviteCode(raw: string): string {
  const compact = raw.replace(/[\s-]+/g, "").toUpperCase();
  return compact.length === 16 ? compact.match(/.{4}/g)!.join("-") : compact;
}
