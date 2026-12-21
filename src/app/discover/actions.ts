"use server";

import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { discoveryWaitlistSchema, fieldErrorsFrom, type FormState } from "@/lib/validation";
import { PILOT_LIST_OPEN, WAITLIST_CONSENT_VERSION } from "./consent";

/**
 * Public on purpose: anyone can ask to hear when discovery opens. It stores an
 * email address and a side, nothing else, and gives the same answer whether or
 * not the address was already on the list.
 */
export async function joinDiscoveryWaitlistAction(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!PILOT_LIST_OPEN) return { ok: false, message: "The pilot list is paused. Your details were not saved." };
  const raw = {
    email: String(formData.get("email") ?? ""),
    side: String(formData.get("side") ?? ""),
    consent: formData.get("consent") ?? undefined,
  };
  const values = { email: raw.email, side: raw.side };
  const thanks: FormState = { ok: true, message: "Thank you. If finding lenders and operators opens, we will email you once to check you still want to hear. Nothing else." };
  // A filled-in hidden field means a bot. Say the same as for a person, store nothing.
  if (String(formData.get("website") ?? "") !== "") return thanks;
  const parsed = discoveryWaitlistSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: "Please fix the highlighted fields.", fieldErrors: fieldErrorsFrom(parsed.error), values };
  if (!isSupabaseConfigured()) {
    return { ok: false, message: "The waiting list is switched off in this test version. Your details were not sent anywhere.", values };
  }
  const supabase = (await createClient())!;
  const { error } = await supabase.rpc("join_discovery_waitlist", { p_email: parsed.data.email, p_side: parsed.data.side, p_consent: true, p_consent_version: WAITLIST_CONSENT_VERSION });
  if (error) return { ok: false, message: "We could not add you just now. Please try again in a few minutes.", values };
  return thanks;
}
