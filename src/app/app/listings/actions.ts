"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { dbErrorMessage } from "@/lib/db-errors";
import { draftToRow, isListingAction, parseListingForm, problemsByField } from "@/lib/listings";
import { draftProblems } from "@/lib/marketplace/listing-draft";
import { requireMember } from "@/lib/session";
import type { FormState } from "@/lib/validation";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Save a draft, and optionally send it for checks. Row level security lets
 * operators write only their own drafts, never a status; change_listing()
 * repeats every check before a listing is sent.
 */
export async function saveListingAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const rawId = String(formData.get("listingId") ?? "");
  const id = UUID.test(rawId) ? rawId : null;
  const { supabase, ctx } = await requireMember(id ? `/app/listings/${id}` : "/app/listings/new");
  if (!ctx.roles.includes("operator")) return { ok: false, message: "Only operators can list a development." };
  const values: Record<string, string> = {};
  for (const [k, v] of formData.entries()) if (typeof v === "string" && !k.startsWith("$")) values[k] = v;
  const { draft, errors } = parseListingForm((k) => values[k] ?? "");
  if (Object.keys(errors).length) return { ok: false, message: "Please fix the highlighted fields. Nothing was saved.", fieldErrors: errors, values };

  const row = draftToRow(draft);
  const saved = id
    ? await supabase.from("listings").update(row).eq("id", id).select("id").maybeSingle()
    : await supabase.from("listings").insert(row).select("id").single();
  if (saved.error || !saved.data) return { ok: false, message: saved.error ? dbErrorMessage(saved.error) : "This listing cannot be edited right now.", values };
  const listingId = saved.data.id;
  revalidatePath("/app/listings");

  if (formData.get("intent") === "submit") {
    const problems = draftProblems(draft);
    const { error } = problems.length ? { error: null } : await supabase.rpc("change_listing", { p_listing_id: listingId, p_action: "submit" });
    if (problems.length || error) {
      const message = error ? dbErrorMessage(error) : "Your draft is saved. Fix the highlighted fields before sending it for checks.";
      return { ok: false, message, fieldErrors: problemsByField(problems), values: { ...values, listingId } };
    }
  }
  return { ok: true, message: "Saved.", redirectTo: `/app/listings/${listingId}`, values: { ...values, listingId } };
}

export async function changeListingAction(formData: FormData): Promise<void> {
  const id = String(formData.get("listingId") ?? "");
  const action = formData.get("action");
  if (!UUID.test(id)) redirect("/app/listings");
  const { supabase } = await requireMember(`/app/listings/${id}`);
  const { error } = isListingAction(action) ? await supabase.rpc("change_listing", { p_listing_id: id, p_action: action }) : { error: true };
  revalidatePath("/app/listings");
  revalidatePath(`/app/listings/${id}`);
  redirect(`/app/listings/${id}${error ? "?error=1" : ""}`);
}

/** Only a draft that was never sent can be deleted (database rule). */
export async function deleteDraftAction(formData: FormData): Promise<void> {
  const id = String(formData.get("listingId") ?? "");
  if (!UUID.test(id)) redirect("/app/listings");
  const { supabase } = await requireMember(`/app/listings/${id}`);
  const { data } = await supabase.from("listings").delete().eq("id", id).select("id");
  if (!data?.length) redirect(`/app/listings/${id}?error=1`);
  revalidatePath("/app/listings");
  redirect("/app/listings");
}
