"use server";

import { dbErrorMessage } from "@/lib/db-errors";
import { invitationRequestSchema } from "@/lib/invitation-requests";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { fieldErrorsFrom, type FormState } from "@/lib/validation";

const THANKS: FormState = {
  ok: true,
  message: "Thank you. A person reads each request. If we can invite you, we will email you a code. If you already have an account with this address, sign in instead.",
};

/** Public on purpose. request_invitation() refuses while the switch is off, and never says whether an address is known. */
export async function requestInvitationAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = Object.fromEntries(["email", "side", "about"].map((k) => [k, String(formData.get(k) ?? "")]));
  // A box people cannot see. Anything that fills it in is a robot, and is told nothing.
  if (formData.get("website")) return THANKS;
  const supabase = await createClient();
  if (!supabase) return { ok: false, message: "Requests are not set up on this site yet. Nothing was sent.", values };
  if (await getSession()) return { ok: false, message: "You already have an account, so there is nothing to ask for.", values };
  const parsed = invitationRequestSchema.safeParse(values);
  if (!parsed.success) return { ok: false, message: "Nothing was sent. Please fix the highlighted fields.", fieldErrors: fieldErrorsFrom(parsed.error), values };
  const { error } = await supabase.rpc("request_invitation", { p_email: parsed.data.email, p_side: parsed.data.side, p_about: parsed.data.about });
  return error ? { ok: false, message: dbErrorMessage(error), values } : THANKS;
}
