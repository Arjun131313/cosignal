import type { MonthlyFacts } from "./database.types";
import { formatDate } from "./format";
import { EVENT_LABELS } from "./milestones";
import { monthLabel } from "./track-record";

/**
 * Words for a monthly update. The facts are built by the database from the
 * loan record (monthly_facts), so the operator cannot leave out a dispute, a
 * delay or an overdue date.
 */
export type FactLine = { text: string; warn?: boolean };

const day = (iso: string) => formatDate(iso);
const ANSWER = { accepted: "The investor accepted on the record. That does not change their agreement.", refused: "The investor refused.", withdrawn: "The operator withdrew it." } as const;

export function factLines(f: MonthlyFacts): FactLine[] {
  const lines: FactLine[] = f.steps.map((s) => ({
    text: `${day(s.at)}: the ${s.side} ${EVENT_LABELS[s.entry]}: ${s.title}`,
    warn: s.entry === "dispute" || s.entry === "delay" || s.entry === "cancel",
  }));
  for (const x of f.extensions) lines.push({ text: `${day(x.asked_at)}: the operator asked for more time, until ${day(x.new_due_on)}. ${x.answer ? ANSWER[x.answer] : `Not answered by ${day(f.as_of)}.`}`, warn: true });
  if (f.updates) lines.push({ text: f.updates === 1 ? "The operator also posted a progress update that month" : `The operator also posted ${f.updates} progress updates that month` });
  if (!lines.length) lines.push({ text: "No steps, requests for more time or progress updates were recorded that month" });
  return lines;
}

/** Where the loan stands on the day the update was drafted or sent. */
export function standing(f: MonthlyFacts): FactLine[] {
  const out: FactLine[] = [];
  if (f.repaid && f.transfer_confirmed === false) out.push({ text: "Both sides say it was repaid, but not that the money was ever transferred, so it does not count as a confirmed repayment", warn: true });
  else if (f.repaid) {
    const due = f.first_due_on;
    const late = Boolean(due && f.repaid_on && f.repaid_on > due);
    out.push({ text: `Both sides confirmed repayment${f.repaid_on ? ` by ${day(f.repaid_on)}` : ""}${due ? `. First due ${day(due)}` : ""}`, warn: late });
  }
  else if (!f.due_on) out.push({ text: "No agreed due date: the two sides recorded different terms", warn: true });
  else {
    const moved = f.first_due_on && f.first_due_on !== f.due_on ? `. First due ${day(f.first_due_on)}` : "";
    const late = f.due_on < f.as_of;
    out.push({ text: `${late ? "Overdue. It was due" : "Due"} ${day(f.due_on)}${moved}`, warn: late || Boolean(moved) });
  }
  for (const title of f.disputed) out.push({ text: `In dispute: ${title}`, warn: true });
  for (const title of f.delayed) out.push({ text: `Delay reported: ${title}`, warn: true });
  if (f.worst_delay) out.push({ text: `An earlier update said the work was ${months(f.worst_delay)} late`, warn: true });
  return out;
}

const months = (n: number) => (n === 1 ? "1 month" : `${n} months`);

export function progressLine(percent: number, delay: number): string {
  return `${percent}% complete, ${delay ? `${months(delay)} late` : "on time"}, the operator says`;
}

/** Plain text for the operator to paste into their own email or message. */
export function monthlyUpdateText(u: { title: string; month: string; percent: number; delay: number; body: string; corrections: string[]; facts: MonthlyFacts }, brand: string): string {
  return [
    `${u.title}: update for ${monthLabel(u.month)}`,
    "",
    progressLine(u.percent, u.delay),
    u.body,
    ...u.corrections.map((c) => `Correction: ${c}`),
    "",
    `On the ${brand} record that month:`,
    ...factLines(u.facts).map((l) => `- ${l.text}`),
    "",
    `Where the loan stood on ${day(u.facts.as_of)}:`,
    ...standing(u.facts).map((l) => `- ${l.text}`),
    "",
    `${brand} keeps the record and has not checked the operator's words or what either side recorded. It never holds or moves money.`,
  ].join("\n");
}
