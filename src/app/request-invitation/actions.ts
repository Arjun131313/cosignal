"use server";

import { dbErrorMessage } from "@/lib/db-errors";
import { invitationRequestSchema } from "@/lib/invitation-requests";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { fieldErrorsFrom, type FormState } from "@/lib/validation";

const CHECK_EMAIL: FormState = {
  ok: true,
  message: "Check your email. We have sent you a link to confirm the address is yours. Your application counts once you have pressed Confirm. Nothing after a few minutes? Look in your spam folder.",
};

/** Public on purpose. request_invitation() refuses while the switch is off, and never says whether an address is known. */
export async function requestInvitationAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = Object.fromEntries(["email", "side", "name", "about"].map((k) => [k, String(formData.get(k) ?? "")]));
  // A box people cannot see. Anything that fills it in is a robot, and is told nothing.
  if (formData.get("website")) return CHECK_EMAIL;
  const supabase = await createClient();
  if (!supabase) return { ok: false, message: "Applications are not set up on this site yet. Nothing was sent.", values };
  if (await getSession()) return { ok: false, message: "You already have an account, so there is nothing to ask for.", values };
  const parsed = invitationRequestSchema.safeParse(values);
  if (!parsed.success) return { ok: false, message: "Nothing was sent. Please fix the highlighted fields.", fieldErrors: fieldErrorsFrom(parsed.error), values };
  const { error } = await supabase.rpc("request_invitation", { p_email: parsed.data.email, p_side: parsed.data.side, p_about: parsed.data.about, p_name: parsed.data.name });
  return error ? { ok: false, message: dbErrorMessage(error), values } : CHECK_EMAIL;
}
