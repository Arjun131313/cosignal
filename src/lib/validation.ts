import { z } from "zod";
import { MEMBER_ROLES } from "./roles";

const email = z.string().trim().toLowerCase().min(1, "Enter your email address.").email("Enter a valid email address, like name@example.com.");

export const passwordRules = z
  .string()
  .min(12, "Use at least 12 characters.")
  .max(128, "Use 128 characters or fewer.")
  .regex(/[a-z]/i, "Include at least one letter.")
  .regex(/[0-9]/, "Include at least one number.");

export const signUpSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name.").max(100, "Use 100 characters or fewer."),
  email,
  password: passwordRules,
  inviteCode: z
    .string()
    .transform((v) => v.replace(/[\s-]+/g, "").toUpperCase())
    .pipe(z.string().regex(/^([0-9A-F]{16})?$/, "Enter the 16-character code from your invitation, for example 1A2B-3C4D-5E6F-7A8B.")),
  terms: z.literal("on", { error: "Confirm you understand what we do and do not do." }),
});

export const signInSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password."),
});

export const resetRequestSchema = z.object({ email });

/** Joining the email list. Consent is required, and nothing else is collected. The database checks the address the same way. */
export const emailListSchema = z.object({
  email: email.max(254, "Use 254 characters or fewer.").regex(/^[a-z0-9][a-z0-9._%+'-]*@/, "Enter a valid email address, like name@example.com."),
  side: z.enum(["operator", "lender"], { error: "Choose whether you are an investor or an operator." }),
  consent: z.literal("on", { error: "Tick the box so we can email you." }),
});

export const newPasswordSchema = z
  .object({ password: passwordRules, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { message: "The passwords do not match.", path: ["confirm"] });

export const closeAccountSchema = z.object({
  password: z.string().min(1, "Enter your password."),
  understood: z.literal("on", { error: "Tick the box to show you understand." }),
});

export const profileSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name.").max(100, "Use 100 characters or fewer."),
  country: z.string().trim().max(56, "Use 56 characters or fewer.").optional().transform((v) => v || null),
  location: z.string().trim().max(100, "Use 100 characters or fewer.").optional().transform((v) => v || null),
  bio: z
    .string()
    .trim()
    .max(1000, "Use 1,000 characters or fewer.")
    .optional()
    .transform((v) => v || null),
});

export const rolesSchema = z.object({
  roles: z.array(z.enum(MEMBER_ROLES as [string, ...string[]])).min(1, "Choose at least one role."),
});

/** Accepts "12 345 678", "zz000001" or "1234567" and returns an 8-character company number. */
export function normaliseCompanyNumber(raw: string): string {
  const compact = raw.replace(/\s+/g, "").toUpperCase();
  return /^\d{1,7}$/.test(compact) ? compact.padStart(8, "0") : compact;
}

export const companyNumberSchema = z.object({
  companyNumber: z
    .string()
    .transform(normaliseCompanyNumber)
    .pipe(z.string().regex(/^[A-Z0-9]{8}$/, "Enter the 8-character company number, for example ZZ000001. Shorter all-number ones are fine too.")),
});

export const totpCodeSchema = z.object({
  code: z
    .string()
    .transform((v) => v.replace(/\s+/g, ""))
    .pipe(z.string().regex(/^\d{6}$/, "Enter the 6-digit code from your authenticator app.")),
});

// ---- Stage 2: loan records, milestones and messages ----

/** "£25,000", "25000" or "25,000.00" -> 25000 (whole pounds). */
function poundsFrom(raw: string): number {
  const cleaned = raw.replace(/[£,\s]/g, "").replace(/\.0+$/, "");
  return /^\d+$/.test(cleaned) ? Number(cleaned) : Number.NaN;
}

/** Catches slips such as 1026 or 2206, which would show a loan as centuries overdue. */
function startDateIsPlausible(date: string): boolean {
  const latest = new Date();
  latest.setUTCFullYear(latest.getUTCFullYear() + 2);
  return date >= "1990-01-01" && date <= latest.toISOString().slice(0, 10);
}

export const termsSchema = z.object({
  amount: z
    .string()
    .transform(poundsFrom)
    .pipe(z.number({ error: "Enter the amount in whole pounds, for example 25,000." }).int().min(1, "Enter an amount of at least £1.").max(100_000_000, "Enter £100,000,000 or less.")),
  rate: z
    .string()
    .transform((v) => v.replace(/[%\s]/g, ""))
    .pipe(z.string().regex(/^\d{1,3}(\.\d{1,2})?$/, "Enter the yearly rate you agreed as a number, for example 9.5."))
    .transform(Number)
    .pipe(z.number().max(100, "Enter a rate of 100 or less.")),
  termMonths: z
    .string()
    .transform((v) => v.trim())
    .pipe(z.string().regex(/^\d{1,3}$/, "Enter the term in whole months, for example 12."))
    .transform(Number)
    .pipe(z.number().min(1, "Enter at least 1 month.").max(600, "Enter 600 months or fewer.")),
  startOn: z.iso.date({ error: "Enter the start date." }).refine(startDateIsPlausible, "Check the year. The start date must be after 1990 and no more than two years from now."),
});

export const dealSchema = termsSchema.extend({
  title: z.string().trim().min(3, "Give the loan a short name, for example \"Bridging loan, Leeds terrace\".").max(120, "Use 120 characters or fewer."),
  side: z.enum(["operator", "investor"], { error: "Choose which side you are on." }),
});

export const joinDealSchema = termsSchema.extend({
  code: z
    .string()
    .transform((v) => v.replace(/[\s-]+/g, "").toUpperCase())
    .pipe(z.string().regex(/^[0-9A-F]{16}$/, "Enter the 16-character code, for example 1A2B-3C4D-5E6F-7A8B.")),
});

export const milestoneEventSchema = z
  .object({
    milestoneId: z.uuid(),
    kind: z.enum(["confirm", "dispute", "delay", "evidence", "cancel", "seen", "more_evidence"]),
    note: z.string().trim().max(1000, "Use 1,000 characters or fewer.").optional().transform((v) => v || null),
  })
  .refine((v) => v.kind === "confirm" || v.kind === "seen" || v.note, { message: "Add a short note so the other side knows why.", path: ["note"] });

export const messageSchema = z.object({
  body: z.string().trim().min(1, "Write a message first.").max(2000, "Use 2,000 characters or fewer."),
});

export type FieldErrors = Record<string, string[] | undefined>;

export type FormState = {
  ok?: boolean;
  message?: string;
  fieldErrors?: FieldErrors;
  values?: Record<string, string>;
  /** Where the browser should go next. Used instead of redirect() when the next page must read fresh data in a new request. */
  redirectTo?: string;
  /** Shown once after starting a loan record; never stored in plain text. */
  inviteCode?: string;
  /** Shown once after making a beta invitation; only its hash is stored. */
  betaCode?: string;
  /** Shown once after making backup codes; only their hashes are stored. */
  backupCodes?: string[];
  /** Shown once after creating a track record link; only its hash is stored. */
  shareToken?: string;
};

export const shareLabelSchema = z.object({
  label: z.string().trim().min(1, "Give the link a name, for example who it is for.").max(80, "Use 80 characters or fewer."),
});

export function fieldErrorsFrom(error: z.ZodError): FieldErrors {
  return z.flattenError(error).fieldErrors as FieldErrors;
}
