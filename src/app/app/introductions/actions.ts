"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ChecklistItem } from "@/lib/database.types";
import { dbErrorMessage } from "@/lib/db-errors";
import { isUuid } from "@/lib/ids";
import { DILIGENCE } from "@/lib/introductions";
import { isIntroAction, parsePreferences } from "@/lib/member-introductions";
import { requireMember } from "@/lib/session";
import type { FormState } from "@/lib/validation";

// Every rule below is checked again by the database functions, which also
// write the audit log and tell the other side.

const GONE: FormState = { ok: false, message: "We could not find that. Go back and try again." };

export async function requestIntroductionAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const listingId = formData.get("listingId");
  if (!isUuid(listingId)) return GONE;
  const { supabase } = await requireMember(`/app/discover/${listingId}`);
  const { data, error } = await supabase.rpc("request_introduction", { p_listing_id: listingId, p_note: String(formData.get("note") ?? "") });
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
  const { error } = await supabase.rpc("send_introduction_message", { p_introduction_id: id, p_body: String(formData.get("body") ?? "") });
  return error ? { ok: false, message: dbErrorMessage(error) } : { ok: true, message: "Sent." };
}

/** The investor's own checklist. Row level security keeps it from everyone else. */
export async function saveChecklistAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const id = formData.get("introductionId");
  if (!isUuid(id)) return GONE;
  const { supabase } = await requireMember(`/app/introductions/${id}`);
  const ticked = DILIGENCE.map((d) => d.key as ChecklistItem).filter((k) => formData.get(k) === "on");
  const { data: had, error: readError } = await supabase.from("introduction_checklist").select("item").eq("introduction_id", id);
  if (readError) return { ok: false, message: dbErrorMessage(readError) };
  const before = had.map((h) => h.item);
  const add = ticked.filter((k) => !before.includes(k));
  const drop = before.filter((k) => !ticked.includes(k));
  const results = [
    add.length ? await supabase.from("introduction_checklist").insert(add.map((item) => ({ introduction_id: id, item }))) : null,
    drop.length ? await supabase.from("introduction_checklist").delete().eq("introduction_id", id).in("item", drop) : null,
  ];
  const error = results.find((r) => r?.error)?.error;
  return error ? { ok: false, message: dbErrorMessage(error) } : { ok: true, message: "Saved. Only you can see this list." };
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
