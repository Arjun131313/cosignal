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
  terms: z.literal("on", { error: "Confirm you understand what we do and do not do." }),
});

export const signInSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password."),
});

export const resetRequestSchema = z.object({ email });

export const newPasswordSchema = z
  .object({ password: passwordRules, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { message: "The passwords do not match.", path: ["confirm"] });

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
    .pipe(z.string().regex(/^[A-Z0-9]{8}$/, "Enter an 8-character company number, for example ZZ000001.")),
});

export const totpCodeSchema = z.object({
  code: z
    .string()
    .transform((v) => v.replace(/\s+/g, ""))
    .pipe(z.string().regex(/^\d{6}$/, "Enter the 6-digit code from your authenticator app.")),
});

export type FieldErrors = Record<string, string[] | undefined>;

export type FormState = {
  ok?: boolean;
  message?: string;
  fieldErrors?: FieldErrors;
  values?: Record<string, string>;
  /** Where the browser should go next. Used instead of redirect() when the next page must read fresh data in a new request. */
  redirectTo?: string;
};

export function fieldErrorsFrom(error: z.ZodError): FieldErrors {
  return z.flattenError(error).fieldErrors as FieldErrors;
}
