"use server";

import { redirect } from "next/navigation";
import type { InvitationState } from "@/lib/database.types";
import { dbErrorMessage } from "@/lib/db-errors";
import { codeFromHash } from "@/lib/invite-code";
import { requireMember } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "@/lib/validation";

/** Public on purpose: whoever holds the code may know why it does or does not work. Looking never uses it up. */
export async function checkInvitationAction(given: string): Promise<InvitationState | null> {
  const code = codeFromHash(String(given));
  if (!code) return { state: "unknown" };
  const supabase = await createClient();
  if (!supabase) return null;
  const { data, error } = await supabase.rpc("invitation_state", { p_code: code });
  return error ? null : data;
}

/** For somebody who already has an account. accept_invitation() adds the invited role and nothing else. */
export async function acceptInvitationAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireMember("/join");
  const { error } = await supabase.rpc("accept_invitation", { p_code: String(formData.get("code") ?? "") });
  if (error) return { ok: false, message: dbErrorMessage(error) };
  redirect("/app/start");
}
