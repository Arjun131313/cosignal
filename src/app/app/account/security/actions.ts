"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { SECURITY_PATH } from "@/lib/access";
import { dbErrorMessage } from "@/lib/db-errors";
import { isUuid } from "@/lib/ids";
import { requireMember } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { removeTwoStep } from "@/lib/two-step-reset";
import type { FormState } from "@/lib/validation";

/** Eight new one-time codes. The database keeps only their hashes and refuses a session without two-step sign-in. */
export async function makeBackupCodesAction(): Promise<FormState> {
  const { supabase } = await requireMember(SECURITY_PATH);
  const { data, error } = await supabase.rpc("make_two_step_backup_codes");
  return error || !data?.length ? { ok: false, message: dbErrorMessage(error) } : { ok: true, backupCodes: data };
}

/**
 * The member has given their password but lost their authenticator app. The
 * database checks the code, counts wrong tries and spends it; only then does
 * the server key remove the old app. The code alone never signs anyone in.
 */
export async function replaceLostPhoneAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, ctx } = await requireMember(SECURITY_PATH);
  const code = String(formData.get("backupCode") ?? "").trim();
  if (!code) return { ok: false, message: "Enter one of your backup codes.", fieldErrors: { backupCode: ["Enter one of your backup codes."] } };
  // Before spending a code, make sure we can act on it.
  const admin = createAdminClient();
  if (!admin) return { ok: false, message: "This cannot be done on this site yet. Your code has not been used." };
  const { data, error } = await supabase.rpc("use_two_step_backup_code", { p_code: code });
  if (error) return { ok: false, message: dbErrorMessage(error) };
  if (data === "too_many") return { ok: false, message: "Too many wrong tries. Wait an hour, then try again." };
  if (data !== "ok") return { ok: false, message: "That code is not right, or has been used already." };
  if (!(await removeTwoStep(admin, ctx.userId))) return { ok: false, message: "We could not remove the old app just now. That code is now used, so please try again with another one." };
  await supabase.auth.signOut({ scope: "others" });
  await supabase.auth.refreshSession();
  redirect(`${SECURITY_PATH}?reset=1`);
}

/** Signs out one other device. The database refuses the one in use, and anybody else's. */
export async function signOutDeviceAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireMember(SECURITY_PATH);
  const id = formData.get("id");
  if (!isUuid(id)) return { ok: false, message: "We could not find that device. Refresh the page and try again." };
  const { error } = await supabase.rpc("end_my_sign_in", { p_id: id });
  revalidatePath(SECURITY_PATH);
  return error ? { ok: false, message: dbErrorMessage(error) } : { ok: true, message: "Signed out." };
}

export async function signOutOthersAction(): Promise<FormState> {
  const { supabase, ctx } = await requireMember(SECURITY_PATH);
  await supabase.rpc("log_event", { action: "account.signed_out_others", target: `user:${ctx.userId}`, reason: "member" });
  const { error } = await supabase.auth.signOut({ scope: "others" });
  revalidatePath(SECURITY_PATH);
  return error ? { ok: false, message: "We could not do that just now. Please try again." } : { ok: true, message: "Everywhere else is signed out." };
}

export async function signOutEverywhereAction(): Promise<FormState> {
  const { supabase, ctx } = await requireMember(SECURITY_PATH);
  await supabase.rpc("log_event", { action: "account.signed_out_everywhere", target: `user:${ctx.userId}`, reason: "member" });
  const { error } = await supabase.auth.signOut({ scope: "global" });
  if (error) return { ok: false, message: "We could not do that just now. Please try again." };
  redirect("/sign-in");
}
