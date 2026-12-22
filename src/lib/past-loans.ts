import { z } from "zod";
import type { PastLoanResult, PastLoanState } from "./database.types";
import type { Tone } from "./milestones";
import type { FormState } from "./validation";

/** Finished loans brought in afterwards. Kept apart from loan records, which both sides confirm as they happen. */

export const MAX_ROWS = 20;

export const PAST_STATE: Record<PastLoanState, { label: string; tone: Tone }> = {
  self_reported: { label: "Self-reported", tone: "neutral" },
  both: { label: "Both say the same, afterwards", tone: "signal" },
  differ: { label: "Answers differ", tone: "rust" },
  review: { label: "Under review", tone: "amber" },
  reviewed: { label: "Reviewed, counts as self-reported", tone: "neutral" },
};

export const PAST_RESULT: Record<PastLoanResult, string> = {
  repaid_by_due: "Repaid by the due date",
  repaid_late: "Repaid late",
  not_repaid: "Not repaid in full",
};

const date = (message: string) => z.string().regex(/^\d{4}-\d{2}-\d{2}$/, message);

const rowSchema = z
  .object({
    title: z.string().trim().min(3, "Use at least 3 characters.").max(120, "Use 120 characters or fewer."),
    amount: z
      .string()
      .transform((v) => Number(v.replace(/[£,\s]/g, "").replace(/\.0+$/, "") || Number.NaN))
      .pipe(z.number({ error: "Enter whole pounds, for example 25,000." }).int("Enter whole pounds.").min(1, "Enter at least £1.").max(100_000_000, "Enter £100,000,000 or less.")),
    start_on: date("Enter the start date."),
    due_on: date("Enter the date it was due back."),
    outcome: z.enum(["repaid", "not_repaid"], { error: "Choose one." }),
    repaid_on: z.string(),
  })
  .superRefine((r, ctx) => {
    const today = new Date().toISOString().slice(0, 10);
    const add = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
    if (r.due_on <= r.start_on) add("due_on", "This must be after the start date.");
    if (r.outcome === "not_repaid" && r.due_on > today) add("due_on", "This loan is still running. Add it to Loans instead.");
    if (r.outcome === "repaid") {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(r.repaid_on)) add("repaid_on", "Enter the date it was repaid.");
      else if (r.repaid_on < r.start_on) add("repaid_on", "This is before the loan started.");
      else if (r.repaid_on > today) add("repaid_on", "This is in the future.");
    }
  })
  .transform((r) => ({ ...r, repaid_on: r.outcome === "repaid" ? r.repaid_on : null }));

export type PastLoanInput = z.output<typeof rowSchema>;
export const ROW_FIELDS = ["title", "amount", "start_on", "due_on", "outcome", "repaid_on"] as const;

/** Reads "3.amount" style fields. Errors come back under the same names. */
export function readPastLoans(formData: FormData): { ok: true; label: string; loans: PastLoanInput[] } | { ok: false; state: FormState } {
  const values: Record<string, string> = {};
  for (const [k, v] of formData) if (typeof v === "string" && !k.startsWith("$")) values[k] = v;
  const rows = String(formData.get("rows") ?? "").split(",").filter((r) => /^\d{1,3}$/.test(r)).slice(0, MAX_ROWS);
  const errors: Record<string, string[]> = {};
  const label = (values.label ?? "").trim();
  if (!label || label.length > 80) errors.label = ["Say who the lender is, in up to 80 characters. Only you see this."];
  const loans: PastLoanInput[] = [];
  for (const n of rows) {
    const parsed = rowSchema.safeParse(Object.fromEntries(ROW_FIELDS.map((f) => [f, values[`${n}.${f}`] ?? ""])));
    if (parsed.success) loans.push(parsed.data);
    else for (const issue of parsed.error.issues) (errors[`${n}.${String(issue.path[0])}`] ??= []).push(issue.message);
  }
  if (!rows.length || Object.keys(errors).length) return { ok: false, state: { ok: false, message: rows.length ? "Please fix the highlighted fields." : "Add at least one loan.", fieldErrors: errors, values } };
  return { ok: true, label, loans };
}

/** Counts for the track record. Never added to the figures from loan records. */
export function pastLoanTotals(loans: readonly { state: PastLoanState; result: PastLoanResult | null }[]) {
  const both = loans.filter((l) => l.state === "both");
  return {
    all: loans.length,
    both: both.length,
    bothByDue: both.filter((l) => l.result === "repaid_by_due").length,
    bothLate: both.filter((l) => l.result === "repaid_late").length,
    bothNotRepaid: both.filter((l) => l.result === "not_repaid").length,
    waiting: loans.filter((l) => l.state === "self_reported" || l.state === "reviewed").length,
    differ: loans.filter((l) => l.state === "differ").length,
    review: loans.filter((l) => l.state === "review").length,
  };
}
