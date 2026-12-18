import type { IntegrityFlagKind, IntegrityStatus } from "./database.types";

/**
 * Safeguards against made-up loans and related-party confirmations. The
 * database runs the checks and decides the status
 * (supabase/migrations/20261218000009_safeguards.sql); this only words it.
 * A flag prompts a human review. It is never a finding of wrongdoing.
 */

/** What both parties see. Deliberately says nothing about which check fired or about the other person. */
export const MEMBER_INTEGRITY_NOTICE: Record<Exclude<IntegrityStatus, "clear">, { title: string; body: string }> = {
  under_review: {
    title: "Picked for a routine review by our staff",
    body:
      "Our automatic checks picked this loan for a routine review by our staff. This is not a finding against anyone. Until the review is done, this loan counts as self-reported on the operator's track record, not as confirmed by both. You do not need to do anything; staff will contact you if they need more.",
  },
  upheld: {
    title: "Reviewed by our staff",
    body:
      "Staff have reviewed this loan. It counts as self-reported on the operator's track record, not as confirmed by both. The record and its full history stay as they are.",
  },
};

/** Labels for the staff queue. */
export const FLAG_LABELS: Record<IntegrityFlagKind, { label: string; why: string }> = {
  lender_is_officer: {
    label: "Name matches a company director or secretary",
    why: "Every word of one side's profile name appears in the name of a current director or secretary of a company the other side linked from Companies House. Names can be shared by unrelated people.",
  },
  shared_surname: {
    label: "Same surname",
    why: "Both profiles have the same surname. Often a coincidence; sometimes the same family.",
  },
  fast_repayment: {
    label: "Repaid within 30 days of the start",
    why: "Both confirmed repayment less than 30 days after the recorded start date. Unusual for a property loan, so staff check the dates are right.",
  },
};

export type ReviewInput = { flagId: number; outcome: "cleared" | "upheld"; reason: string };

/** Checks a staff review form before it is sent. The database checks again. */
export function parseReview(form: { flagId?: unknown; outcome?: unknown; reason?: unknown }): { ok: true; value: ReviewInput } | { ok: false; message: string } {
  const flagId = Number(form.flagId);
  if (!Number.isSafeInteger(flagId) || flagId <= 0) return { ok: false, message: "Unknown flag." };
  if (form.outcome !== "cleared" && form.outcome !== "upheld") return { ok: false, message: "Choose clear or uphold." };
  const reason = typeof form.reason === "string" ? form.reason.trim() : "";
  if (reason.length < 5 || reason.length > 1000) return { ok: false, message: "Give a reason of 5 to 1,000 characters. It is kept permanently." };
  return { ok: true, value: { flagId, outcome: form.outcome, reason } };
}
