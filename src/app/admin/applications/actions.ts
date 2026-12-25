"use server";

import { revalidatePath } from "next/cache";
import type { ApplicationDecision } from "@/lib/database.types";
import { dbErrorMessage } from "@/lib/db-errors";
import { isUuid } from "@/lib/ids";
import { requireMember } from "@/lib/session";
import type { FormState } from "@/lib/validation";

const DECISIONS: readonly string[] = ["take", "release", "priority", "note", "ask", "recommend", "approve", "refuse", "restrict"] satisfies ApplicationDecision[];
const PATH = "/admin/applications";

/** The database checks who is asking, that every check is passed, and that two different people are involved. */
export async function decideAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { supabase } = await requireMember(PATH);
  const [id, action] = [f.get("id"), String(f.get("action") ?? "")];
  if (!isUuid(id) || !DECISIONS.includes(action)) return { ok: false, message: "Choose what to do." };
  const { error } = await supabase.rpc("decide_application", { p_id: id, p_action: action as ApplicationDecision, p_body: String(f.get("body") ?? "") || null });
  if (error) return { ok: false, message: dbErrorMessage(error) };
  revalidatePath(`${PATH}/${id}`);
  return { ok: true, message: "Saved." };
}

export async function recordCheckAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { supabase } = await requireMember(PATH);
  const id = f.get("id");
  if (!isUuid(id)) return { ok: false, message: "We could not find that. Go back and try again." };
  const get = (k: string) => String(f.get(k) ?? "");
  const { error } = await supabase.rpc("record_application_check", { p_id: id, p_kind: get("kind"), p_outcome: get("outcome"), p_method: get("method"), p_scope: get("scope") });
  if (error) return { ok: false, message: dbErrorMessage(error) };
  revalidatePath(`${PATH}/${id}`);
  return { ok: true, message: "Check recorded." };
}
