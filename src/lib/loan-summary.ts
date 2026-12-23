import type { DealParty, DealStatus, MilestoneStateRow } from "./database.types";

export type LoanNow = { kind: "key" | "mine" | "wait" | "none"; label: string; title: string; note: string; pos?: number };

type Step = Pick<MilestoneStateRow, "pos" | "title" | "status" | "operator_position" | "investor_position">;

/** The one thing to look at next on a loan, for the person reading it. */
export function loanNow(status: DealStatus, steps: readonly Step[], me: DealParty): LoanNow {
  if (status === "invited") return { kind: "wait", label: "Next", title: "The other side joins", note: "Steps can be confirmed after that" };
  if (status === "withdrawn") return { kind: "none", label: "Next", title: "Nothing", note: "This record was withdrawn" };
  const mine = (s: Step) => (me === "operator" ? s.operator_position : s.investor_position);
  const theirs = (s: Step) => (me === "operator" ? s.investor_position : s.operator_position);
  const live = steps.filter((s) => s.status !== "cancelled");
  // Something they have confirmed and I have not answered comes before the next step in order.
  const key = live.find((s) => theirs(s) === "confirm" && mine(s) === null);
  if (key) return { kind: "key", label: "Please confirm", title: key.title, note: "The other side says this has happened. Do you agree?", pos: key.pos };
  const next = live.find((s) => mine(s) === null);
  if (next) return { kind: "mine", label: "Next step", title: next.title, note: theirs(next) === "dispute" ? "The other side disputes this step" : next.status === "delayed" ? "A delay has been reported on this step" : "Neither of you has confirmed this yet", pos: next.pos };
  const open = live.find((s) => theirs(s) !== "confirm" || mine(s) !== "confirm");
  if (open) return { kind: "wait", label: "Still open", title: open.title, note: open.status === "disputed" ? "Disputed" : "Waiting for the other side", pos: open.pos };
  return { kind: "none", label: "Next step", title: "Nothing left to confirm", note: live.length < steps.length ? "Every step you did not cancel is confirmed by both" : "Every step is confirmed by both" };
}

/**
 * The steps in the order they matter to the reader. Trouble is always its own
 * group, so a dispute or a delay can never end up inside a closed list.
 */
export function stepGroups<T extends Step>(steps: readonly T[], now: LoanNow) {
  const next = steps.find((s) => s.pos === now.pos && now.kind !== "wait") ?? null;
  const rest = steps.filter((s) => s !== next);
  const trouble = rest.filter((s) => s.status === "disputed" || s.status === "delayed");
  const waiting = rest.filter((s) => s.status === "one_party");
  const later = rest.filter((s) => s.status === "pending");
  const done = rest.filter((s) => !trouble.includes(s) && !waiting.includes(s) && !later.includes(s));
  return { next, trouble, waiting, later, done };
}
