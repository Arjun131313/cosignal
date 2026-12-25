import type { DealParty, IntroductionAction, InvestorPreferencesFields, IntroductionStatus, MyIntroductionRow } from "./database.types";
import { WISHES } from "./discover";
import { PROPERTY_TYPES, REGIONS, SECURITY, STRATEGIES } from "./marketplace/types";
import type { FieldErrors } from "./validation";

/**
 * Real introductions, saved in the database (supabase/migrations/20261221000230).
 * The browser-only demonstration is src/lib/introductions. The database makes
 * every decision again; this file holds the words and the form reading.
 */

const them: Record<DealParty, string> = { investor: "the operator", operator: "the investor" };

type Intro = Pick<MyIntroductionRow, "side" | "started_by" | "status">;

export const INTRO_STATUS: Record<IntroductionStatus, { label: string; tone: "neutral" | "amber" | "signal" }> = {
  requested: { label: "Waiting for an answer", tone: "amber" },
  accepted: { label: "Accepted by both", tone: "signal" },
  declined: { label: "Declined", tone: "neutral" },
  withdrawn: { label: "Withdrawn", tone: "neutral" },
  ended: { label: "Ended", tone: "neutral" },
};

export const iAsked = (i: Intro) => i.side === i.started_by;

export function introNote(i: Intro): string {
  const other = them[i.side];
  switch (i.status) {
    case "requested":
      return iAsked(i) ? `You asked. Messages open if ${other} accepts.` : `${other === "the operator" ? "The operator" : "An investor"} asked to be introduced. There is no obligation to accept.`;
    case "accepted":
      return "Both of you accepted, so you can message each other and use the document room.";
    case "declined":
      return iAsked(i) ? `Declined by ${other}. You cannot ask again about this development.` : "You declined this introduction.";
    case "withdrawn":
      return iAsked(i) ? "You withdrew this before it was answered." : "Withdrawn before you answered.";
    case "ended":
      return "This introduction has ended. The messages stay readable, and the document room is closed.";
  }
}

/** Buttons this side can use now. The side that asked can never accept. */
export function introActions(i: Intro): { action: IntroductionAction; label: string }[] {
  if (i.status === "accepted") return [{ action: "end", label: "End this introduction" }];
  if (i.status !== "requested") return [];
  return iAsked(i)
    ? [{ action: "withdraw", label: "Withdraw" }]
    : [
        { action: "accept", label: "Accept" },
        { action: "decline", label: "Decline" },
      ];
}

export const isIntroAction = (v: unknown): v is IntroductionAction => v === "accept" || v === "decline" || v === "withdraw" || v === "end";

/** An investor's name reaches an operator only after acceptance; until then they are a reference. */
export const otherLabel = (i: Pick<MyIntroductionRow, "side" | "other_name" | "investor_ref">) => i.other_name ?? (i.side === "operator" ? `Investor ${i.investor_ref}` : "The operator");

export const FILE_KINDS = ["Valuation", "Title", "Planning", "Costs", "Insurance", "Other"] as const;
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

export function fileProblem(f: { name: string; size: number }): string | null {
  if (!/^[^/\\]{1,116}\.pdf$/i.test(f.name)) return "Choose a PDF with a name of up to 120 characters.";
  if (f.size < 1) return "That file is empty.";
  if (f.size > MAX_FILE_BYTES) return "Files can be up to 10 MB.";
  return null;
}

/** A PDF starts with "%PDF-". Stops another kind of file being stored under a .pdf name. */
export const looksLikePdf = (firstBytes: Uint8Array) => new TextDecoder("latin1").decode(firstBytes.slice(0, 5)) === "%PDF-";

export function formatSize(bytes: number): string {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function parsePreferences(form: FormData) {
  const errors: FieldErrors = {};
  const chosen = (name: string, options: readonly string[]) => options.filter((o) => form.getAll(name).includes(o));
  const months = (name: string) => {
    const n = Number(String(form.get(name) ?? ""));
    if (!Number.isInteger(n) || n < 3 || n > 36) errors[name] = ["Enter whole months, from 3 to 36."];
    return n;
  };
  const whole = (name: string, min: number, max: number, message: string) => {
    const raw = String(form.get(name) ?? "").replace(/[£,%\s]/g, "");
    if (!raw) return null;
    const n = /^\d{1,9}$/.test(raw) ? Number(raw) : Number.NaN;
    if (!(n >= min && n <= max)) errors[name] = [message];
    return n;
  };
  const strength: InvestorPreferencesFields["strength"] = {};
  for (const { key } of WISHES) {
    const v = form.get(`strength_${key}`);
    if (v === "must" || v === "prefer" || v === "flexible") strength[key] = v;
  }
  const row: InvestorPreferencesFields = {
    findable: form.get("findable") === "on",
    strategies: chosen("strategies", STRATEGIES),
    regions: chosen("regions", REGIONS),
    months_min: months("monthsMin"),
    months_max: months("monthsMax"),
    property_types: chosen("propertyTypes", PROPERTY_TYPES),
    security: chosen("security", SECURITY),
    amount_min: whole("amountMin", 1_000, 100_000_000, "Enter whole pounds, £1,000 or more, or leave it empty."),
    amount_max: whole("amountMax", 1_000, 100_000_000, "Enter whole pounds, £1,000 or more, or leave it empty."),
    borrowing_max: whole("borrowingMax", 1, 100, "Enter a percentage from 1 to 100, or leave it empty."),
    projects_min: whole("projectsMin", 1, 100, "Enter a number from 1 to 100, or leave it empty."),
    strength,
  };
  // A must-have with nothing chosen would quietly do nothing.
  const empty: [keyof typeof strength, boolean, string, string][] = [
    ["regions", !row.regions.length, "strength_regions", "Choose at least one area, or make areas flexible."],
    ["strategies", !row.strategies.length, "strength_strategies", "Choose at least one kind of project, or make it flexible."],
    ["property_types", !row.property_types.length, "strength_property_types", "Choose at least one property type, or make it flexible."],
    ["security", !row.security.length, "strength_security", "Choose at least one kind of security, or make it flexible."],
    ["amount", row.amount_min === null && row.amount_max === null, "strength_amount", "Enter an amount, or make it flexible."],
    ["borrowing", row.borrowing_max === null, "strength_borrowing", "Enter a percentage, or make borrowing flexible."],
    ["projects", row.projects_min === null, "strength_projects", "Enter a number, or make experience flexible."],
  ];
  for (const [key, nothing, field, message] of empty) if (strength[key] === "must" && nothing) errors[field] = [message];
  if (row.amount_min !== null && row.amount_max !== null && row.amount_min > row.amount_max) errors.amountMax = ["The largest amount must not be smaller than the smallest."];
  if (!Object.keys(errors).length && row.months_min > row.months_max) errors.monthsMax = ["The longest loan must not be shorter than the shortest."];
  return { row, errors };
}
