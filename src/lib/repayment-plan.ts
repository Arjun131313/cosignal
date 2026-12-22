import type { LoanExtensionRow, RepaymentPlanEventRow, RepaymentRoute, RepaymentStep } from "./database.types";
import { daysUntil } from "./repayments";

/**
 * How the operator says a loan will be repaid, and requests for more time.
 * The database (20261223000410) holds the rules; this only reads the lines in
 * order and labels them.
 */

/** The plan opens this many days before the due date. */
export const PLAN_OPENS_DAYS = 90;

export const ROUTES: Record<RepaymentRoute, { label: string; steps: readonly RepaymentStep[] }> = {
  sale: { label: "Selling the property", steps: ["agent_instructed", "offer_accepted", "solicitor_instructed", "contracts_exchanged", "completion_booked"] },
  refinance: { label: "Refinancing", steps: ["application_sent", "valuation_booked", "valuation_done", "offer_received", "solicitor_instructed", "completion_booked"] },
  own_funds: { label: "Own funds", steps: ["date_proposed"] },
};

export const STEP_LABELS: Record<RepaymentStep, string> = {
  agent_instructed: "Estate agent instructed",
  offer_accepted: "Offer accepted",
  solicitor_instructed: "Solicitor instructed",
  contracts_exchanged: "Contracts exchanged",
  completion_booked: "Completion date booked",
  application_sent: "Application sent to the new lender",
  valuation_booked: "Valuation booked",
  valuation_done: "Valuation done",
  offer_received: "Written offer received",
  date_proposed: "Repayment date proposed to the lender",
};

export const isRoute = (v: unknown): v is RepaymentRoute => typeof v === "string" && Object.hasOwn(ROUTES, v);
export const isStep = (v: unknown): v is RepaymentStep => typeof v === "string" && Object.hasOwn(STEP_LABELS, v);

type Line = Pick<RepaymentPlanEventRow, "id" | "kind" | "value" | "created_at">;

export type PlanNow = { route: RepaymentRoute; since: string; steps: { step: RepaymentStep; doneAt: string | null }[]; done: number; changed: number };

/** The current plan. Ticks count from the latest route; an unticked step is not done. */
export function planNow(lines: readonly Line[]): PlanNow | null {
  const ordered = [...lines].sort((a, b) => a.id - b.id);
  const routes = ordered.filter((l) => l.kind === "route");
  const route = routes.at(-1);
  if (!route || !isRoute(route.value)) return null;
  const doneAt = new Map<string, string | null>();
  for (const l of ordered) if (l.id > route.id) doneAt.set(l.value, l.kind === "done" ? l.created_at : null);
  const steps = ROUTES[route.value].steps.map((step) => ({ step, doneAt: doneAt.get(step) ?? null }));
  return { route: route.value, since: route.created_at, steps, done: steps.filter((s) => s.doneAt).length, changed: routes.length - 1 };
}

/** One line of the plan's history, in plain words. */
export function planLine(l: Line): string {
  if (l.kind === "route") return `Plan: ${isRoute(l.value) ? ROUTES[l.value].label.toLowerCase() : l.value}`;
  const step = isStep(l.value) ? STEP_LABELS[l.value] : l.value;
  return l.kind === "done" ? step : `${step}: tick taken off`;
}

type Extension = Pick<LoanExtensionRow, "was_due_on" | "new_due_on" | "asked_at" | "answer" | "answered_at">;

/** The dates on a loan: the one first agreed, and the latest one both sides accepted. */
export function dueDates(termsDue: string | null, extensions: readonly Extension[]): { original: string | null; now: string | null; extended: boolean; waiting: boolean } {
  const accepted = extensions.filter((x) => x.answer === "accepted").sort((a, b) => a.answered_at!.localeCompare(b.answered_at!));
  return {
    original: accepted[0]?.was_due_on ?? termsDue,
    now: accepted.at(-1)?.new_due_on ?? termsDue,
    extended: accepted.length > 0,
    waiting: extensions.some((x) => !x.answer),
  };
}

export const planOpen = (due: string | null, today: string) => due !== null && daysUntil(due, today) <= PLAN_OPENS_DAYS;
