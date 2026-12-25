import type { InvoiceRow, MembershipState, MyMembershipRow, PlanKey } from "./database.types";
import { formatDate } from "./format";
import { PLANS } from "./pricing";

/** Words for a membership. The rules live in the database: start_membership(), change_membership() and apply_billing_event(). */
export const planName = (plan: PlanKey) => PLANS.find((p) => p.id === plan)!.name;

/** "£40" or "£40.50" */
export const pounds = (pence: number) => `£${(pence / 100).toLocaleString("en-GB", { minimumFractionDigits: pence % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;

export const STATES: Record<MembershipState, string> = { started: "Not finished", trial: "Free trial", active: "Paid", payment_failed: "Payment failed", ended: "Ended" };

export const INVOICE_STATES: Record<InvoiceRow["status"], string> = { to_pay: "To pay", paid: "Paid", failed: "Payment failed", refunded: "Refunded" };

/** One sentence: where the membership stands and what happens next. */
export function whereItStands(m: MyMembershipRow): string {
  if (!m.ref || !m.plan || !m.monthly_pence) return "You have no membership yet.";
  const price = `${pounds(m.monthly_pence)} a month before any VAT`;
  if (m.state === "ended") return `Your ${planName(m.plan)} membership ended${m.ended_at ? ` on ${formatDate(m.ended_at)}` : ""}.`;
  if (m.cancel_on) return `You have cancelled. Your membership runs until ${formatDate(m.cancel_on)}, and you will not be charged again.`;
  if (m.state === "started") return "You chose a plan but have not finished. Nothing has been charged.";
  if (m.state === "payment_failed") {
      const from = m.paid_until ?? m.trial_ends_at;
      if (!m.covered || !from) return "Your last payment did not go through, so new investors cannot find you. Put it right to be found again.";
      return `Your last payment did not go through. Put it right by ${formatDate(new Date(Date.parse(from) + 14 * 86_400_000).toISOString())}, or new investors will stop being able to find you.`;
    }
  if (m.state === "trial") return `Your free trial runs until ${m.trial_ends_at ? formatDate(m.trial_ends_at) : "a date we are confirming"}. After that it is ${price}.`;
  return `You pay ${price}.${m.paid_until ? ` Your next payment is due on ${formatDate(m.paid_until)}.` : ""}`;
}

export type MembershipChange = "cancel" | "keep" | "switch" | "stay";

/** What this member can do now, matching what change_membership() accepts. */
export function changesOpen(m: MyMembershipRow, now: number): MembershipChange[] {
  if (!m.ref || m.state === "ended") return [];
  if (m.cancel_on) return Date.parse(m.cancel_on) > now ? ["keep"] : [];
  return [...(m.next_plan ? (["stay"] as const) : m.state === "active" ? (["switch"] as const) : []), "cancel"];
}
