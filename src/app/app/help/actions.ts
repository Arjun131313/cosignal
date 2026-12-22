"use server";

import { dbErrorMessage } from "@/lib/db-errors";
import { isHelpKind } from "@/lib/help";
import { isUuid } from "@/lib/ids";
import { requireMember } from "@/lib/session";
import type { FormState } from "@/lib/validation";

/** Sends one question or complaint to staff. ask_for_help() checks the member is on the loan and limits how many a day. */
export async function askForHelpAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { supabase } = await requireMember("/app/help");
  const [kind, loan, body] = [f.get("kind"), f.get("loan"), String(f.get("body") ?? "")];
  if (!isHelpKind(kind)) return { ok: false, message: "Choose what it is about." };
  if (kind === "loan" && !isUuid(loan)) return { ok: false, message: "Choose which loan it is about." };
  const { error } = await supabase.rpc("ask_for_help", { p_kind: kind, p_body: body, p_deal_id: isUuid(loan) ? loan : null });
  return error ? { ok: false, message: dbErrorMessage(error) } : { ok: true, message: "Sent. The answer will appear on this page and we will tell you in your notifications." };
}
