import type { FormState } from "./validation";

/**
 * The "are you a person" check (Cloudflare Turnstile) on the forms that take a
 * password or send an email. Off until NEXT_PUBLIC_TURNSTILE_SITE_KEY is set.
 * Supabase checks the token itself, with the secret key saved in its dashboard,
 * so the check also covers anyone who calls Supabase without using our pages.
 */
export const TOKEN_FIELD = "humanToken";

export function humanCheckKey(): string | null {
  return process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || null;
}

/** What to pass to Supabase, or an answer for the member if the check has not finished. */
export function humanToken(formData: FormData): { token?: string; waiting?: FormState } {
  if (!humanCheckKey()) return {};
  const token = String(formData.get(TOKEN_FIELD) ?? "").trim();
  return token ? { token } : { waiting: { ok: false, message: HUMAN_CHECK_FAILED } };
}

export const HUMAN_CHECK_FAILED = "The check that you are a person has not finished. Wait for it to show a tick, then try again.";
