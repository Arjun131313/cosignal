"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { dbErrorMessage } from "@/lib/db-errors";
import { isMemberRole } from "@/lib/roles";
import { requireMember } from "@/lib/session";
import type { FormState } from "@/lib/validation";

/** Make a one-time code. create_beta_invite() checks staff and two-step sign-in, keeps only a hash, and logs it. */
export async function createInviteAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireMember("/admin/invites");
  const values = { label: String(formData.get("label") ?? "").trim(), side: String(formData.get("side") ?? "") };
  if (!values.label || values.label.length > 80) return { ok: false, fieldErrors: { label: ["Give it a label of up to 80 characters."] }, values };
  if (!isMemberRole(values.side)) return { ok: false, message: "Choose a role.", values };
  const { data, error } = await supabase.rpc("create_beta_invite", { p_label: values.label, p_side: values.side });
  if (error || !data) return { ok: false, message: dbErrorMessage(error), values };
  revalidatePath("/admin/invites");
  return { ok: true, betaCode: data, values: { label: "", side: values.side } };
}

export async function withdrawInviteAction(formData: FormData): Promise<void> {
  const { supabase } = await requireMember("/admin/invites");
  const { error } = await supabase.rpc("revoke_beta_invite", { p_invite_id: String(formData.get("inviteId") ?? "") });
  revalidatePath("/admin/invites");
  redirect(`/admin/invites${error ? "?error=1" : ""}`);
}

export type RequestAnswerState = { code?: string; message?: string };

/** Yes makes a code; no deletes the request. The code is shown only once, so an answered request stays on the page until the person joins. */
export async function answerRequestAction(_prev: RequestAnswerState, formData: FormData): Promise<RequestAnswerState> {
  const { supabase } = await requireMember("/admin/invites");
  const invite = formData.get("answer") === "yes";
  const { data, error } = await supabase.rpc("answer_invitation_request", { p_request_id: String(formData.get("requestId") ?? ""), p_invite: invite });
  if (error || (invite && !data)) return { message: dbErrorMessage(error) };
  if (invite) return { code: data! };
  revalidatePath("/admin/invites");
  return {};
}
