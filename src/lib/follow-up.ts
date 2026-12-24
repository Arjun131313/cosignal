import { formatDate, formatPounds } from "@/lib/format";
import {
  INVESTOR_ACTIVITY,
  INVESTOR_LOANS,
  INVESTOR_MESSAGES,
  OPERATOR_ENQUIRIES,
  OPERATOR_REPAYMENTS,
  developmentBySlug,
  matchesFor,
  operatorBySlug,
  whyShown,
  type DemoLoan,
  type OperatorRepayment,
  type Preferences,
} from "@/lib/marketplace";
import { midSentence } from "@/lib/introductions";

/**
 * Tools that bring people back between loans: getting ready to repay, keeping
 * track of conversations, seeing where money is concentrated, and notices.
 * Demonstration only. Nothing here scores, advises or contacts anyone.
 */

/** The demonstration has its own date, so its pages read the same for everyone. */
export const DEMO_AS_AT = "2026-12-17";

const DAY = 86_400_000;
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY);
const daysBefore = (date: string, n: number) => new Date(Date.parse(date) - n * DAY).toISOString().slice(0, 10);

/* ---------------- Getting ready to repay ---------------- */

export const REMINDER_DAYS = [90, 60, 30, 14, 7] as const;

export type RepaymentDay = { due: string; loans: OperatorRepayment[]; total: number; share: number; daysLeft: number; reminders: { days: number; on: string }[] };

/** What falls due on each day, soonest first, as a share of everything still owed. */
export function repaymentDays(rows: readonly OperatorRepayment[] = OPERATOR_REPAYMENTS, asAt: string = DEMO_AS_AT): RepaymentDay[] {
  const owed = rows.filter((r) => r.state === "On track");
  const all = owed.reduce((s, r) => s + r.capital, 0);
  return Array.from(new Set(owed.map((r) => r.due)))
    .sort()
    .map((due) => {
      const loans = owed.filter((r) => r.due === due);
      const total = loans.reduce((s, r) => s + r.capital, 0);
      return { due, loans, total, share: all ? total / all : 0, daysLeft: daysBetween(asAt, due), reminders: REMINDER_DAYS.map((days) => ({ days, on: daysBefore(due, days) })).filter((r) => r.on >= asAt) };
    });
}

/** A day that carries this much of everything owed is worth saying out loud. */
export const CONCENTRATED = 0.4;

export const PREP_TASKS = [
  { key: "exit", label: "Show where the money will come from", hint: "Such as a refinance offer or an agreed sale. Say what you hold and its date." },
  { key: "figures", label: "Agree the exact amounts with each investor", hint: "Include interest. We never see or check it." },
  { key: "account", label: "Confirm bank details through your solicitors", hint: "By phone, on a number you already had. Never from an email." },
  { key: "tell", label: "Tell each investor the plan and the date", hint: "Say early if the date looks at risk." },
  { key: "fallback", label: "Write down what you will do if it is late", hint: "Ask for more time before the date, not after." },
] as const;
export type PrepKey = (typeof PREP_TASKS)[number]["key"];
export type PrepAnswer = { who: string; note: string; done: boolean };
export type Prep = Partial<Record<PrepKey, PrepAnswer>>;

/** Ticking the exit off needs a note of what is held, so it cannot be waved through. */
export function prepProblem(key: PrepKey, a: PrepAnswer): string | null {
  if (a.done && !a.who.trim()) return "Say who is responsible before you mark it as done.";
  if (key === "exit" && a.done && a.note.trim().length < 10) return "Say what evidence you hold (at least 10 characters).";
  return null;
}

/* ---------------- Investor conversations ---------------- */

export const STAGES = ["New", "Talking", "Doing their checks", "Agreeing terms", "Loan running", "Repaid", "Paused", "Closed"] as const;
export type Stage = (typeof STAGES)[number];

export type ContactEdit = { stage?: Stage; notes: { at: string; text: string }[]; remindOn?: string; moves: { at: string; to: Stage }[] };
export type Contact = { ref: string; name: string; project: string; lastHeard: string; stage: Stage; edit: ContactEdit };

export const NO_EDITS: ContactEdit = { notes: [], moves: [] };

/** Everyone who has asked or lent, once each. Labels only: never a name, a balance or a document. */
export function contacts(edits: Record<string, ContactEdit>): Contact[] {
  const base = new Map<string, Omit<Contact, "edit">>();
  for (const e of OPERATOR_ENQUIRIES)
    base.set(e.investorRef, { ref: e.investorRef, name: `Investor ${e.investorRef}`, project: developmentBySlug(e.developmentSlug)!.title, lastHeard: e.date, stage: "New" });
  for (const r of OPERATOR_REPAYMENTS.filter((x) => x.state === "On track"))
    if (!base.has(r.investor)) base.set(r.investor, { ref: r.investor, name: r.investor, project: r.project, lastHeard: "", stage: "Loan running" });
  return [...base.values()].map((c) => ({ ...c, stage: edits[c.ref]?.stage ?? c.stage, edit: edits[c.ref] ?? NO_EDITS }));
}

export function moveStage(e: ContactEdit, to: Stage, at: string): ContactEdit {
  return { ...e, stage: to, moves: [...e.moves, { at, to }] };
}

export function noteProblem(text: string): string | null {
  const t = text.trim();
  if (t.length < 3) return "Write a note first.";
  return t.length > 500 ? "Keep the note under 500 characters." : null;
}

/* ---------------- Where an investor's money is ---------------- */

export const EXPOSURE_VIEWS = {
  operator: { label: "Operator", of: (l: DemoLoan) => operatorBySlug(l.operatorSlug)!.company },
  development: { label: "Development", of: (l: DemoLoan) => developmentBySlug(l.developmentSlug)!.title },
  location: { label: "Location", of: (l: DemoLoan) => developmentBySlug(l.developmentSlug)!.place.region },
  strategy: { label: "Strategy", of: (l: DemoLoan) => developmentBySlug(l.developmentSlug)!.strategy },
  security: { label: "Security", of: (l: DemoLoan) => developmentBySlug(l.developmentSlug)!.security },
  due: { label: "Due back", of: (l: DemoLoan) => quarter(l.due) },
} as const;
export type ExposureView = keyof typeof EXPOSURE_VIEWS;

export function quarter(date: string): string {
  const m = Number(date.slice(5, 7));
  return `${["January to March", "April to June", "July to September", "October to December"][Math.ceil(m / 3) - 1]} ${date.slice(0, 4)}`;
}

export type Slice = { name: string; amount: number; share: number; loans: number; first: string };

/** Capital still lent, split one way. Repaid loans are no longer exposed to anything, so they are left out. */
export function exposure(by: ExposureView, loans: readonly DemoLoan[] = INVESTOR_LOANS): Slice[] {
  const live = loans.filter((l) => l.status !== "Repaid");
  const total = live.reduce((s, l) => s + l.capital, 0);
  const out = new Map<string, Slice>();
  for (const l of live) {
    const name = EXPOSURE_VIEWS[by].of(l);
    const x = out.get(name) ?? { name, amount: 0, share: 0, loans: 0, first: l.due };
    out.set(name, { ...x, amount: x.amount + l.capital, share: (x.amount + l.capital) / total, loans: x.loans + 1, first: l.due < x.first ? l.due : x.first });
  }
  const rows = [...out.values()];
  // Dates read in order; everything else, largest first.
  return by === "due" ? rows.sort((a, b) => a.first.localeCompare(b.first)) : rows.sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));
}

/* ---------------- Notices ---------------- */

export const NOTICE_KINDS = {
  repayment: "Repayments coming up",
  step: "Steps and checks",
  message: "Messages",
  update: "Project updates",
  match: "New projects that match",
} as const;
export type NoticeKind = keyof typeof NOTICE_KINDS;

export const FREQUENCIES = { each: "One by one", daily: "Daily summary", weekly: "Weekly summary", off: "Off" } as const;
export type Frequency = keyof typeof FREQUENCIES;
export type NoticeChoices = Record<NoticeKind, Frequency>;
export const DEFAULT_CHOICES: NoticeChoices = { repayment: "each", step: "each", message: "each", update: "each", match: "weekly" };

/** Missing a repayment or a disputed step costs too much, so these cannot be switched off. */
export const ALWAYS_ON: readonly NoticeKind[] = ["repayment", "step"];

export type Notice = { id: string; kind: NoticeKind; date: string; text: string; href: string };

/** Everything the investor would be told, newest first, one entry per event. */
export function investorNotices(p: Preferences, asAt: string = DEMO_AS_AT): Notice[] {
  const out: Notice[] = [];
  for (const l of INVESTOR_LOANS.filter((x) => x.status !== "Repaid")) {
    // Only the latest reminder: the earlier ones say the same thing with an older number.
    const passed = REMINDER_DAYS.filter((d) => daysBefore(l.due, d) <= asAt).at(-1);
    if (passed && l.due >= asAt)
      out.push({ id: `due-${l.id}`, kind: "repayment", date: daysBefore(l.due, passed), text: `${formatPounds(l.capital)} is due back on ${formatDate(l.due)}.`, href: "#calendar" });
  }
  for (const a of INVESTOR_ACTIVITY.filter((x) => x.kind !== "message"))
    out.push({ id: `act-${a.date}-${a.kind}`, kind: a.kind === "update" ? "update" : "step", date: a.date, text: a.text, href: a.kind === "check" ? "#verification" : a.kind === "update" ? "#updates" : "#portfolio" });
  for (const m of INVESTOR_MESSAGES) out.push({ id: `msg-${m.date}-${m.operatorSlug}`, kind: "message", date: m.date, text: `${m.from} at ${m.company} sent you a message.`, href: "#messages" });
  for (const m of matchesFor(p)) {
    const age = daysBetween(m.development.listed, asAt);
    if (age >= 0 && age <= 30)
      out.push({ id: `match-${m.development.slug}`, kind: "match", date: m.development.listed, text: `New: ${midSentence(m.development.title)} in ${m.development.place.town}. ${whyShown(m)}${m.unmet.length ? ` Not a full match: ${m.unmet.join(" ")}` : ""}`, href: `/marketplace/developments/${m.development.slug}` });
  }
  return out.sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
}

/** Monday of the week a date falls in. */
export function weekStart(date: string): string {
  const day = (new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7;
  return daysBefore(date, day);
}

export type NoticeGroup = { id: string; date: string; title: string | null; items: Notice[] };

/** Applies the choices: single entries, or one summary for each day or week. A kind that is off is left out. */
export function arrange(notices: readonly Notice[], choices: NoticeChoices): NoticeGroup[] {
  const groups = new Map<string, NoticeGroup>();
  for (const n of notices) {
    const f = choices[n.kind] === "off" && ALWAYS_ON.includes(n.kind) ? "each" : choices[n.kind];
    if (f === "off") continue;
    const start = f === "weekly" ? weekStart(n.date) : n.date;
    const id = f === "each" ? n.id : `${f}-${start}`;
    const g = groups.get(id) ?? { id, date: start, title: f === "each" ? null : f === "daily" ? `Summary for ${formatDate(start)}` : `Summary for the week of ${formatDate(start)}`, items: [] };
    g.items.push(n);
    if (n.date > g.date) g.date = n.date;
    groups.set(id, g);
  }
  return [...groups.values()].sort((a, b) => b.date.localeCompare(a.date));
}
