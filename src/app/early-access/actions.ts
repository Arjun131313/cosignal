"use server";

import { dbErrorMessage } from "@/lib/db-errors";
import { LIST_CONSENT_VERSION } from "@/lib/email-list";
import { listOwner } from "@/lib/email-list-open";
import { createClient } from "@/lib/supabase/server";
import { emailListSchema, fieldErrorsFrom, type FormState } from "@/lib/validation";

/** Public on purpose. The database refuses while the list is closed, and the answer never says whether an address was already on it. */
export async function joinEmailListAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = { email: String(formData.get("email") ?? ""), consent: formData.get("consent") ? "on" : "", side: String(formData.get("side") ?? "") };
  // A box people cannot see. Anything that fills it in is a robot, and is told nothing.
  if (formData.get("website")) return { ok: true };
  const supabase = await createClient();
  if (!supabase || !listOwner()) return { ok: false, message: "The email list is not open yet. Your address was not saved.", values };
  const parsed = emailListSchema.safeParse({ email: values.email, side: formData.get("side"), consent: formData.get("consent") ?? undefined });
  if (!parsed.success) return { ok: false, message: "You are not on the list yet. Please fix the highlighted part.", fieldErrors: fieldErrorsFrom(parsed.error), values };
  const { error } = await supabase.rpc("join_discovery_waitlist", { p_email: parsed.data.email, p_side: parsed.data.side, p_consent: true, p_consent_version: LIST_CONSENT_VERSION });
  return error ? { ok: false, message: dbErrorMessage(error), values } : { ok: true, values: { side: parsed.data.side } };
}
