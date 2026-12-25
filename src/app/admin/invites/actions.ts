"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { dbErrorMessage } from "@/lib/db-errors";
import { isUuid } from "@/lib/ids";
import { isMemberRole } from "@/lib/roles";
import { requireMember } from "@/lib/session";
import type { FormState } from "@/lib/validation";

/** Make a one-time code. create_beta_invite() checks staff and two-step sign-in, keeps only a hash, and logs it. */
export async function createInviteAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireMember("/admin/invites");
  const values = { label: String(formData.get("label") ?? "").trim(), side: String(formData.get("side") ?? ""), email: String(formData.get("email") ?? "").trim() };
  if (!values.label || values.label.length > 80) return { ok: false, fieldErrors: { label: ["Give it a label of up to 80 characters."] }, values };
  if (!isMemberRole(values.side)) return { ok: false, message: "Choose a role.", values };
  if (values.email && !z.email().safeParse(values.email).success) return { ok: false, fieldErrors: { email: ["Enter a valid email address, like name@example.com."] }, values };
  const { data, error } = await supabase.rpc("create_beta_invite", { p_label: values.label, p_side: values.side, p_email: values.email || null });
  if (error || !data) return { ok: false, message: dbErrorMessage(error), values };
  revalidatePath("/admin/invites");
  return { ok: true, betaCode: data, values: { label: "", side: values.side, sentTo: values.email } };
}

export async function withdrawInviteAction(formData: FormData): Promise<void> {
  const { supabase } = await requireMember("/admin/invites");
  const { error } = await supabase.rpc("revoke_beta_invite", { p_invite_id: String(formData.get("inviteId") ?? "") });
  revalidatePath("/admin/invites");
  redirect(`/admin/invites${error ? "?error=1" : ""}`);
}

/** A new code in place of an unused one, which stops working. */
export async function replaceInviteAction(_prev: RequestAnswerState, formData: FormData): Promise<RequestAnswerState> {
  const { supabase } = await requireMember("/admin/invites");
  const { data, error } = await supabase.rpc("reissue_beta_invite", { p_invite_id: String(formData.get("inviteId") ?? "") });
  return error || !data ? { message: dbErrorMessage(error) } : { code: data };
}

/** Who looks after an application, and notes only staff see. */
export async function updateRequestAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireMember("/admin/invites");
  const to = formData.get("assignedTo");
  const { error } = await supabase.rpc("update_invitation_request", { p_request_id: String(formData.get("requestId") ?? ""), p_assigned_to: isUuid(to) ? to : null, p_note: String(formData.get("note") ?? "") });
  return error ? { ok: false, message: dbErrorMessage(error) } : { ok: true, message: "Saved." };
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
