"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ChecklistAnswer } from "@/lib/database.types";
import { dbErrorMessage } from "@/lib/db-errors";
import { isUuid } from "@/lib/ids";
import { DILIGENCE } from "@/lib/introductions";
import { SHARE, isIntroAction, parsePreferences, ukMoment } from "@/lib/member-introductions";
import { requireMember } from "@/lib/session";
import type { FormState } from "@/lib/validation";

// Every rule below is checked again by the database functions, which also
// write the audit log and tell the other side.

const GONE: FormState = { ok: false, message: "We could not find that. Go back and try again." };

export async function requestIntroductionAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const listingId = formData.get("listingId");
  if (!isUuid(listingId)) return GONE;
  const { supabase } = await requireMember(`/app/discover/${listingId}`);
  const { data, error } = await supabase.rpc("request_introduction", { p_listing_id: listingId, p_note: String(formData.get("note") ?? ""), p_share: SHARE.map((s) => s.key).filter((k) => formData.getAll("share").includes(k)) });
  if (error) return { ok: false, message: dbErrorMessage(error) };
  revalidatePath("/app/introductions");
  // Moved on by the server: the refreshed page no longer shows this form, so the form cannot do it.
  redirect(`/app/introductions/${data}`);
}

export async function inviteInvestorAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireMember("/app/investors");
  const listingId = formData.get("listingId");
  if (!isUuid(listingId)) return { ok: false, message: "Choose one of your published listings." };
  const { data, error } = await supabase.rpc("invite_investor", { p_listing_id: listingId, p_ref: String(formData.get("ref") ?? ""), p_note: String(formData.get("note") ?? "") });
  if (error) return { ok: false, message: dbErrorMessage(error) };
  revalidatePath("/app/introductions");
  // Moved on by the server: the refreshed page no longer shows this form, so the form cannot do it.
  redirect(`/app/introductions/${data}`);
}

export async function changeIntroductionAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const id = formData.get("introductionId");
  const action = formData.get("action");
  if (!isUuid(id) || !isIntroAction(action)) return GONE;
  const { supabase } = await requireMember(`/app/introductions/${id}`);
  const { error } = await supabase.rpc("change_introduction", { p_introduction_id: id, p_action: action });
  revalidatePath("/app/introductions");
  return error ? { ok: false, message: dbErrorMessage(error) } : { ok: true };
}

export async function sendIntroductionMessageAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const id = formData.get("introductionId");
  if (!isUuid(id)) return GONE;
  const { supabase } = await requireMember(`/app/introductions/${id}`);
  const { error } = await supabase.rpc("send_introduction_message", { p_introduction_id: id, p_body: String(formData.get("body") ?? ""), p_reply_to: Number(formData.get("replyTo")) || null, p_file_id: isUuid(formData.get("fileId")) ? String(formData.get("fileId")) : null, p_wanted: String(formData.get("wanted") ?? "") || null });
  return error ? { ok: false, message: dbErrorMessage(error) } : { ok: true, message: "Sent." };
}

/** The investor's own checklist. Row level security keeps it from everyone else. */
export async function saveChecklistAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const id = formData.get("introductionId");
  if (!isUuid(id)) return GONE;
  const { supabase } = await requireMember(`/app/introductions/${id}`);
  const { data: had, error: readError } = await supabase.from("introduction_checklist").select("item, answer").eq("introduction_id", id);
  if (readError) return { ok: false, message: dbErrorMessage(readError) };
  const answers: readonly ChecklistAnswer[] = ["done", "skipped", "more_wanted"];
  for (const { key } of DILIGENCE) {
    const answer = answers.find((x) => x === formData.get(key));
    const before = had.find((h) => h.item === key)?.answer;
    if (answer === before) continue;
    const { error } = !answer
      ? await supabase.from("introduction_checklist").delete().eq("introduction_id", id).eq("item", key)
      : before
        ? await supabase.from("introduction_checklist").update({ answer, done_at: new Date().toISOString() }).eq("introduction_id", id).eq("item", key)
        : await supabase.from("introduction_checklist").insert({ introduction_id: id, item: key, answer });
    if (error) return { ok: false, message: dbErrorMessage(error) };
  }
  return { ok: true, message: "Saved. Only you can see this list." };
}

/** One call to the database for the small buttons on an introduction. */
async function onIntroduction(formData: FormData, run: (supabase: Awaited<ReturnType<typeof requireMember>>["supabase"], id: string) => PromiseLike<{ error: { code?: string; message: string } | null }>, done?: string): Promise<FormState> {
  const id = formData.get("introductionId");
  if (!isUuid(id)) return GONE;
  const { supabase } = await requireMember(`/app/introductions/${id}`);
  const { error } = await run(supabase, id);
  revalidatePath("/app/introductions");
  return error ? { ok: false, message: dbErrorMessage(error) } : { ok: true, message: done };
}
const text = (f: FormData, name: string) => String(f.get(name) ?? "");

export async function setStageAction(_prev: FormState, f: FormData): Promise<FormState> {
  return onIntroduction(f, (s, id) => s.rpc("set_introduction_stage", { p_introduction_id: id, p_stage: text(f, "stage") }), "Saved. The other side can see it.");
}
export async function markIntroductionAction(_prev: FormState, f: FormData): Promise<FormState> {
  return onIntroduction(f, (s, id) => s.rpc("mark_introduction", { p_introduction_id: id, p_mark: text(f, "mark") }));
}
export async function settleRequestAction(_prev: FormState, f: FormData): Promise<FormState> {
  return onIntroduction(f, (s) => s.rpc("settle_file_request", { p_message_id: Number(f.get("messageId")) || 0, p_as: text(f, "as") }));
}
export async function fileAccessAction(_prev: FormState, f: FormData): Promise<FormState> {
  return onIntroduction(f, (s, id) => s.rpc("set_file_access", { p_introduction_id: id, p_file_id: text(f, "fileId"), p_allowed: f.get("allowed") === "yes" }));
}
export async function markPaperAction(_prev: FormState, f: FormData): Promise<FormState> {
  return onIntroduction(f, (s, id) => s.rpc("mark_file_reviewed", { p_introduction_id: id, p_file_id: text(f, "fileId"), p_state: text(f, "state") || null, p_note: text(f, "note") }), "Saved. Only you can see this.");
}
export async function proposeMeetingAction(_prev: FormState, f: FormData): Promise<FormState> {
  const at = ukMoment(text(f, "startsAt"));
  if (!at) return { ok: false, message: "Choose a date and a time." };
  return onIntroduction(f, (s, id) => s.rpc("propose_meeting", { p_introduction_id: id, p_kind: text(f, "kind"), p_starts_at: at, p_minutes: Number(f.get("minutes")) || 0, p_place: text(f, "place"), p_note: text(f, "note") }), "Suggested. They have been told.");
}
export async function answerMeetingAction(_prev: FormState, f: FormData): Promise<FormState> {
  return onIntroduction(f, (s) => s.rpc("answer_meeting", { p_meeting_id: text(f, "meetingId"), p_action: text(f, "answer") }));
}
export async function blockAction(_prev: FormState, f: FormData): Promise<FormState> {
  if (f.get("sure") !== "on") return { ok: false, message: "Tick the box first." };
  return onIntroduction(f, (s, id) => s.rpc("block_other_side", { p_introduction_id: id }), "Blocked. You can unblock them from your list of introductions, but what has ended stays ended.");
}
export async function unblockAction(_prev: FormState, f: FormData): Promise<FormState> {
  const id = f.get("blockId");
  if (!isUuid(id)) return GONE;
  const { supabase } = await requireMember("/app/introductions");
  const { error } = await supabase.rpc("unblock_member", { p_block_id: id });
  return error ? { ok: false, message: dbErrorMessage(error) } : { ok: true };
}

export async function reportIntroductionAction(formData: FormData): Promise<void> {
  const id = formData.get("introductionId");
  if (!isUuid(id)) redirect("/app/introductions");
  const { supabase } = await requireMember(`/app/introductions/${id}`);
  const message = Number(formData.get("messageId") ?? "");
  const { error } = await supabase.rpc("report_introduction", { p_introduction_id: id, p_message_id: Number.isInteger(message) && message > 0 ? message : null, p_reason: String(formData.get("reason") ?? "") });
  redirect(`/app/introductions/${id}?reported=${error ? 0 : 1}`);
}

export async function savePreferencesAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, ctx } = await requireMember("/app/preferences");
  const { row, errors } = parsePreferences(formData);
  if (Object.keys(errors).length) return { ok: false, message: "Nothing was saved.", fieldErrors: errors };
  // Not an upsert: members may not write user_id, which the database fills in.
  const updated = await supabase.from("investor_preferences").update(row).eq("user_id", ctx.userId).select("ref").maybeSingle();
  const error = updated.error ?? (updated.data ? null : (await supabase.from("investor_preferences").insert(row)).error);
  if (error) return { ok: false, message: dbErrorMessage(error) };
  return { ok: true, message: row.findable ? "Saved. Operators can find you by reference, without your name." : "Saved. Operators cannot find you." };
}
