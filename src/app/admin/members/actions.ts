"use server";

import type { FoundMemberRow } from "@/lib/database.types";
import { dbErrorMessage } from "@/lib/db-errors";
import { isUuid } from "@/lib/ids";
import { requireMember } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { removeTwoStep } from "@/lib/two-step-reset";
import type { FormState } from "@/lib/validation";

export type SearchState = { message?: string; found?: FoundMemberRow[] };

/** Sent as a form, not in the address, so names and emails do not end up in browser history or server logs. */
export async function findMembersAction(_prev: SearchState, f: FormData): Promise<SearchState> {
  const { supabase } = await requireMember("/admin/members");
  const { data, error } = await supabase.rpc("staff_find_members", { p_query: String(f.get("q") ?? "") });
  return error ? { message: dbErrorMessage(error) } : { found: data };
}

const NOT_FOUND: FormState = { ok: false, message: "We could not find that member. Go back and try again." };

export async function suspendAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { supabase } = await requireMember("/admin/members");
  const id = f.get("id");
  if (!isUuid(id)) return NOT_FOUND;
  const { error } = await supabase.rpc("suspend_member", { p_user: id, p_reason: String(f.get("reason") ?? "") });
  return error ? { ok: false, message: dbErrorMessage(error) } : { ok: true };
}

export async function liftSuspensionAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { supabase } = await requireMember("/admin/members");
  const id = f.get("id");
  if (!isUuid(id)) return NOT_FOUND;
  const { error } = await supabase.rpc("lift_suspension", { p_user: id, p_reason: String(f.get("reason") ?? "") });
  return error ? { ok: false, message: dbErrorMessage(error) } : { ok: true };
}

/** The database checks for an administrator and logs how they checked who the member is; only then is the old app removed. */
export async function resetTwoStepAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { supabase } = await requireMember("/admin/members");
  const id = f.get("id");
  if (!isUuid(id)) return NOT_FOUND;
  const admin = createAdminClient();
  if (!admin) return { ok: false, message: "This cannot be done on this site yet." };
  const { error } = await supabase.rpc("allow_two_step_reset", { p_user: id, p_reason: String(f.get("reason") ?? "") });
  if (error) return { ok: false, message: dbErrorMessage(error) };
  return (await removeTwoStep(admin, id)) ? { ok: true, message: "Done. They set up a new authenticator app when they next sign in." } : { ok: false, message: "The old app could not be removed. Please try again." };
}

/** For a company linked by the wrong person. staff_unlink_company() checks for an administrator, tells the member and logs the reason. */
export async function unlinkCompanyAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { supabase } = await requireMember("/admin/members");
  const id = f.get("id");
  if (!isUuid(id)) return NOT_FOUND;
  const { error } = await supabase.rpc("staff_unlink_company", { p_user: id, p_number: String(f.get("number") ?? ""), p_reason: String(f.get("reason") ?? "") });
  return error ? { ok: false, message: dbErrorMessage(error) } : { ok: true, message: "Removed. Someone else can link the company now." };
}
