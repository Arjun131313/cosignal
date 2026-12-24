import type { DealParty } from "./database.types";
import { formatPounds } from "./format";

/**
 * Money recorded on a loan after it starts: a further amount lent, or part of
 * the capital repaid. We never move money. One side records what happened and
 * the other answers, and the balance changes only when both sides agree.
 */

export type MoneyKind = "further" | "part";
export const MONEY_KINDS: Record<MoneyKind, string> = { further: "Further amount lent", part: "Part of the capital repaid" };

/** The other side's four answers, then what the side that recorded it can do. */
export const ANSWERS = {
  confirm: { label: "Confirm", said: "confirmed it" },
  seen: { label: "I have seen this", said: "has seen it and not yet agreed" },
  evidence: { label: "Ask for evidence", said: "asked for evidence" },
  disagree: { label: "Disagree", said: "disagreed" },
  shown: { label: "Describe the evidence", said: "described the evidence" },
  withdraw: { label: "Withdraw it", said: "withdrew it" },
} as const;
export type AnswerKind = keyof typeof ANSWERS;

export type MoneyAnswer = { by: DealParty; kind: AnswerKind; at: string; note?: string };
export type MoneyEntry = { id: number; kind: MoneyKind; pounds: number; on: string; by: DealParty; at: string; answers: MoneyAnswer[] };

export type MoneyStatus = "waiting" | "seen" | "evidence" | "disagreed" | "confirmed" | "withdrawn";
export const MONEY_STATUS: Record<MoneyStatus, string> = {
  waiting: "Confirmed by one side",
  seen: "Seen, not agreed",
  evidence: "Evidence asked for",
  disagreed: "Disputed",
  confirmed: "Confirmed by both",
  withdrawn: "Withdrawn",
};

export function moneyStatus(e: MoneyEntry): MoneyStatus {
  const last = e.answers.at(-1)?.kind;
  if (last === "confirm") return "confirmed";
  if (last === "withdraw") return "withdrawn";
  if (last === "seen") return "seen";
  if (last === "evidence") return "evidence";
  if (last === "disagree") return "disagreed";
  // Describing evidence does not settle a disagreement. Only the other side can.
  if (last === "shown" && e.answers.some((a) => a.kind === "disagree")) return "disagreed";
  return "waiting";
}

const signed = (e: MoneyEntry) => (e.kind === "further" ? e.pounds : -e.pounds);
const settled = (e: MoneyEntry) => ["confirmed", "withdrawn"].includes(moneyStatus(e));

/** Capital still owed, counting only what both sides confirmed. */
export const balance = (lent: number, entries: readonly MoneyEntry[]): number => entries.filter((e) => moneyStatus(e) === "confirmed").reduce((t, e) => t + signed(e), lent);

/** What would change if every unanswered entry were confirmed. */
export const unsettled = (entries: readonly MoneyEntry[]): MoneyEntry[] => entries.filter((e) => !settled(e));

export type MoneyInput = { kind: MoneyKind; pounds: number; on: string };

export function moneyProblem(lent: number, entries: readonly MoneyEntry[], x: MoneyInput, now: string): string | null {
  if (!Number.isInteger(x.pounds) || x.pounds < 1) return "Enter the amount in whole pounds.";
  if (x.pounds > 10_000_000) return "Check the amount. It is more than £10,000,000.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(x.on) || Number.isNaN(Date.parse(x.on))) return "Enter the date it was paid.";
  if (x.on > now) return "Record a payment after it has happened, not before.";
  if (x.kind === "part") {
    const waiting = unsettled(entries).filter((e) => e.kind === "part").reduce((t, e) => t + e.pounds, 0);
    const left = balance(lent, entries) - waiting;
    if (x.pounds === left && !waiting) return "That is all the capital still owed. Confirm the “Capital repaid” step above instead.";
    if (x.pounds >= left) return `That is ${x.pounds === left ? "all of" : "more than"} the ${formatPounds(left)} still owed${waiting ? " once the repayments waiting for an answer are counted" : ""}.`;
  }
  return null;
}

export function recordMoney(lent: number, entries: readonly MoneyEntry[], x: MoneyInput, by: DealParty, now: string): MoneyEntry[] | null {
  if (moneyProblem(lent, entries, x, now)) return null;
  return [...entries, { id: (entries.at(-1)?.id ?? 0) + 1, ...x, by, at: now, answers: [] }];
}

/** The answers one side can give to one entry now. */
export function answersFor(e: MoneyEntry, me: DealParty): AnswerKind[] {
  const s = moneyStatus(e);
  if (s === "confirmed" || s === "withdrawn") return [];
  if (me === e.by) return ["shown", "withdraw"];
  return (["confirm", "seen", "evidence", "disagree"] as const).filter((k) => !(k === "seen" && e.answers.length) && !(k === "evidence" && s === "evidence") && !(k === "disagree" && s === "disagreed"));
}

const NEEDS_NOTE: AnswerKind[] = ["evidence", "disagree", "shown", "withdraw"];
export const needsNote = (k: AnswerKind) => NEEDS_NOTE.includes(k);

export function answerProblem(lent: number, entries: readonly MoneyEntry[], id: number, me: DealParty, kind: AnswerKind, note: string): string | null {
  const e = entries.find((x) => x.id === id);
  if (!e || !answersFor(e, me).includes(kind)) return "That answer is not open to you now.";
  if (needsNote(kind) && note.trim().length < 10) return "Say why in a sentence (at least 10 characters). Both sides will see it.";
  if (kind === "confirm" && balance(lent, entries) + signed(e) <= 0) return "Confirming this would leave nothing owed. Settle the other entries first, or use the “Capital repaid” step.";
  return null;
}

export function answerMoney(lent: number, entries: readonly MoneyEntry[], id: number, me: DealParty, kind: AnswerKind, note: string, now: string): MoneyEntry[] | null {
  if (answerProblem(lent, entries, id, me, kind, note)) return null;
  const said = note.trim().slice(0, 500);
  return entries.map((e) => (e.id === id ? { ...e, answers: [...e.answers, { by: me, kind, at: now, ...(said ? { note: said } : {}) }] } : e));
}

/** Keep only known fields from an earlier visit. */
export function cleanMoney(v: unknown): MoneyEntry[] {
  const list = (x: unknown) => (Array.isArray(x) ? x : []);
  const party = (x: unknown): DealParty => (x === "operator" ? "operator" : "investor");
  return list(v)
    .filter((e) => e && Object.hasOwn(MONEY_KINDS, String(e.kind)) && Number.isInteger(e.pounds) && e.pounds > 0)
    .map((e, n) => ({
      id: n + 1,
      kind: e.kind as MoneyKind,
      pounds: e.pounds as number,
      on: String(e.on).slice(0, 10),
      by: party(e.by),
      at: String(e.at).slice(0, 10),
      answers: list(e.answers)
        .filter((a) => a && Object.hasOwn(ANSWERS, String(a.kind)))
        .map((a) => ({ by: party(a.by), kind: a.kind as AnswerKind, at: String(a.at).slice(0, 10), ...(a.note ? { note: String(a.note).slice(0, 500) } : {}) })),
    }));
}
