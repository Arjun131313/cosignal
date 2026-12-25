"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { dbErrorMessage } from "@/lib/db-errors";
import { COMPARE_MAX, idList, searchFromQuery } from "@/lib/discover";
import { isUuid } from "@/lib/ids";
import { requireMember } from "@/lib/session";
import type { FormState } from "@/lib/validation";

// The database checks again, for every one of these, that the member may see the thing and that the row is theirs.

const GONE: FormState = { ok: false, message: "We could not find that. Go back and try again." };
const text = (f: FormData, name: string) => String(f.get(name) ?? "").trim();
const kindOf = (f: FormData) => (text(f, "kind") === "operator" ? "operator" : "project");

/** Report a listing to staff. report_listing() checks the member can see it. */
export async function reportListingAction(formData: FormData): Promise<void> {
  const id = String(formData.get("listingId") ?? "");
  if (!isUuid(id)) redirect("/app/discover");
  const { supabase } = await requireMember(`/app/discover/${id}`);
  const { error } = await supabase.rpc("report_listing", { p_listing_id: id, p_reason: String(formData.get("reason") ?? "") });
  redirect(`/app/discover/${id}?reported=${error ? 0 : 1}`);
}

export async function saveAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const target = formData.get("target");
  if (!isUuid(target)) return GONE;
  const { supabase } = await requireMember("/app/saved");
  const { error } = await supabase.rpc("save_item", { p_kind: kindOf(formData), p_target: target, ...(formData.has("note") ? { p_note: text(formData, "note") } : {}) });
  if (error) return { ok: false, message: dbErrorMessage(error) };
  if (!formData.has("note")) await supabase.rpc("count_use", { p_name: "saved" });
  revalidatePath("/app/saved");
  return { ok: true, message: formData.has("note") ? "Saved. Only you can read your note." : undefined };
}

export async function unsaveAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const id = formData.get("savedId");
  if (!isUuid(id)) return GONE;
  const { supabase } = await requireMember("/app/saved");
  const { error } = await supabase.from("saved_items").delete().eq("id", id);
  revalidatePath("/app/saved");
  return error ? { ok: false, message: dbErrorMessage(error) } : { ok: true };
}

export async function saveSearchAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireMember("/app/discover");
  const { filters } = searchFromQuery(text(formData, "search"));
  const { error } = await supabase.rpc("save_search", { p_name: text(formData, "name"), p_filters: filters, p_alert: formData.get("alert") === "on" });
  if (error) return { ok: false, message: dbErrorMessage(error) };
  revalidatePath("/app/saved");
  return { ok: true, message: "Saved. You will find it under Saved." };
}

export async function changeSearchAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const id = formData.get("searchId");
  if (!isUuid(id)) return GONE;
  const { supabase } = await requireMember("/app/saved");
  const doing = text(formData, "do");
  const { error } = doing === "delete" ? await supabase.from("saved_searches").delete().eq("id", id) : await supabase.from("saved_searches").update({ alert: doing === "alert_on" }).eq("id", id);
  revalidatePath("/app/saved");
  return error ? { ok: false, message: dbErrorMessage(error) } : { ok: true };
}

export async function createShortlistAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireMember("/app/saved");
  const { error } = await supabase.rpc("create_shortlist", { p_name: text(formData, "name") });
  if (error) return { ok: false, message: dbErrorMessage(error) };
  revalidatePath("/app/saved");
  return { ok: true, message: "Shortlist made. Put saved projects or operators on it below." };
}

export async function deleteShortlistAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const id = formData.get("shortlistId");
  if (!isUuid(id)) return GONE;
  const { supabase } = await requireMember("/app/saved");
  const { error } = await supabase.from("shortlists").delete().eq("id", id);
  revalidatePath("/app/saved");
  return error ? { ok: false, message: dbErrorMessage(error) } : { ok: true };
}

/** The note on a saved thing and the shortlists it is on, saved together. */
export async function keepAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const savedId = formData.get("savedId");
  const target = formData.get("target");
  if (!isUuid(savedId) || !isUuid(target)) return GONE;
  const { supabase } = await requireMember("/app/saved");
  const noted = await supabase.rpc("save_item", { p_kind: kindOf(formData), p_target: target, p_note: text(formData, "note") });
  if (noted.error) return { ok: false, message: dbErrorMessage(noted.error) };
  const wanted = new Set(formData.getAll("lists").filter(isUuid));
  const { data: on, error } = await supabase.from("shortlist_items").select("shortlist_id").eq("saved_id", savedId);
  if (error) return { ok: false, message: dbErrorMessage(error) };
  const now = new Set(on.map((x) => x.shortlist_id));
  const add = [...wanted].filter((x) => !now.has(x));
  const drop = [...now].filter((x) => !wanted.has(x));
  const results = await Promise.all([
    add.length ? supabase.from("shortlist_items").insert(add.map((shortlist_id) => ({ shortlist_id, saved_id: savedId }))) : null,
    drop.length ? supabase.from("shortlist_items").delete().eq("saved_id", savedId).in("shortlist_id", drop) : null,
  ]);
  revalidatePath("/app/saved");
  const failed = results.find((r) => r?.error)?.error;
  return failed ? { ok: false, message: dbErrorMessage(failed) } : { ok: true, message: "Saved. Only you can see this." };
}

export async function clearHistoryAction(): Promise<FormState> {
  const { supabase, ctx } = await requireMember("/app/saved");
  const { error } = await supabase.from("recent_views").delete().eq("user_id", ctx.userId);
  revalidatePath("/app/saved");
  return error ? { ok: false, message: dbErrorMessage(error) } : { ok: true };
}

/** Opens the comparison for the boxes ticked. */
export async function compareAction(formData: FormData): Promise<void> {
  redirect(`/app/discover/compare?ids=${idList(formData.getAll("ids").map(String), COMPARE_MAX).join(",")}`);
}
