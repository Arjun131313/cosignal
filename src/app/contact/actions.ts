"use server";

import { CONTACT_TOPICS, contactSchema, visitorContactSchema } from "@/lib/contact";
import { dbErrorMessage } from "@/lib/db-errors";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { fieldErrorsFrom, type FormState } from "@/lib/validation";

const sent = (reference?: string): FormState => ({ ok: true, message: `Sent.${reference ? ` Your reference is ${reference}, so keep a note of it.` : ""} Our staff will read it and reply by email. We cannot promise how quickly yet.` });

/**
 * Open to members before two-step sign-in, because losing that device is a
 * reason to write. send_contact_message() decides who may send, uses a
 * member's own login email whatever is passed, and limits how often.
 */
export async function sendContactAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = Object.fromEntries(["topic", "email", "body"].map((k) => [k, String(formData.get(k) ?? "")]));
  // A box people cannot see. Anything that fills it in is a robot, and is told nothing.
  if (formData.get("website")) return sent();
  const supabase = await createClient();
  if (!supabase) return { ok: false, message: "Messages are not set up on this site yet. Nothing was sent.", values };
  const session = await getSession();
  const parsed = session ? contactSchema.safeParse(values) : visitorContactSchema.safeParse(values);
  if (!parsed.success) return { ok: false, message: "Nothing was sent. Please fix the highlighted fields.", fieldErrors: fieldErrorsFrom(parsed.error), values };
  const email = session?.ctx.email ?? values.email.trim();
  const { data, error } = await supabase.rpc("send_contact_message", { p_email: email, p_topic: parsed.data.topic satisfies (typeof CONTACT_TOPICS)[number], p_body: parsed.data.body });
  return error ? { ok: false, message: dbErrorMessage(error), values } : sent(data);
}
