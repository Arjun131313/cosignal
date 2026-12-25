"use server";

import { dbErrorMessage } from "@/lib/db-errors";
import { isUuid } from "@/lib/ids";
import { requireMember } from "@/lib/session";
import type { FormState } from "@/lib/validation";

/** answer_help_request() checks staff and two-step sign-in, tells the member and logs it. */
export async function answerHelpAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { supabase } = await requireMember("/admin/help");
  const id = f.get("id");
  if (!isUuid(id)) return { ok: false, message: "We could not find that. Go back and try again." };
  const { error } = await supabase.rpc("answer_help_request", { p_id: id, p_answer: String(f.get("answer") ?? "") });
  return error ? { ok: false, message: dbErrorMessage(error) } : { ok: true, message: "Sent." };
}

export async function assignHelpAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { supabase } = await requireMember("/admin/help");
  const id = f.get("id");
  const who = f.get("assignedTo");
  if (!isUuid(id)) return { ok: false, message: "We could not find that. Go back and try again." };
  const { error } = await supabase.rpc("assign_help_request", { p_id: id, p_assigned_to: isUuid(who) ? who : null, p_priority: f.get("priority") === "high" ? "high" : "normal" });
  return error ? { ok: false, message: dbErrorMessage(error) } : { ok: true, message: "Saved." };
}
