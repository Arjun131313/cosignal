"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { poundsOrNull } from "@/lib/budget";
import { dbErrorMessage } from "@/lib/db-errors";
import { isUuid } from "@/lib/ids";
import { PHOTO_BUCKET, PHOTOS_NOT_SET_UP, checkStoredPhoto } from "@/lib/photo-store";
import { requireMember } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import type { FormState } from "@/lib/validation";
import type { PhotoStart } from "@/components/building-photos";

// The database functions check that the property is the member's own, that they
// used two-step sign-in, and write the audit log.

const GONE: FormState = { ok: false, message: "We could not find that. Go back and try again." };
const text = (f: FormData, name: string) => String(f.get(name) ?? "").trim();
const whole = (v: string) => (/^\d{1,3}\s*%?$/.test(v) ? parseInt(v, 10) : Number.NaN);

export async function savePropertyAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { supabase } = await requireMember("/app/properties");
  const rawId = f.get("propertyId");
  const id = isUuid(rawId) ? rawId : null;
  const { data, error } = await supabase.rpc("save_property", { p_id: id, p_name: text(f, "name"), p_town: text(f, "town") });
  if (error) return { ok: false, message: dbErrorMessage(error) };
  revalidatePath("/app/properties");
  if (!id) redirect(`/app/properties/${data}`);
  return { ok: true, message: "Saved." };
}

export async function deletePropertyAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { supabase } = await requireMember("/app/properties");
  const id = f.get("propertyId");
  if (!isUuid(id)) return GONE;
  const { error } = await supabase.rpc("delete_property", { p_property_id: id });
  if (error) return { ok: false, message: dbErrorMessage(error) };
  revalidatePath("/app/properties");
  redirect("/app/properties");
}

export async function setLoanPropertyAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { supabase } = await requireMember("/app/properties");
  const [dealId, propertyId] = [f.get("dealId"), f.get("propertyId")];
  if (!isUuid(dealId)) return { ok: false, message: "Choose a loan." };
  const { error } = await supabase.rpc("set_loan_property", { p_deal_id: dealId, p_property_id: isUuid(propertyId) ? propertyId : null });
  return error ? { ok: false, message: dbErrorMessage(error) } : { ok: true };
}

export async function postPropertyUpdateAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { supabase } = await requireMember("/app/properties");
  const id = f.get("propertyId");
  if (!isUuid(id)) return GONE;
  const [percent, delay] = [whole(text(f, "percent")), whole(text(f, "delay"))];
  const [budget, spent] = [poundsOrNull(text(f, "budget")), poundsOrNull(text(f, "spent"))];
  if (Number.isNaN(percent)) return { ok: false, message: "Enter how much is complete, from 0 to 100." };
  if (Number.isNaN(delay)) return { ok: false, message: "Enter the delay in whole months, or 0." };
  if (Number.isNaN(budget) || Number.isNaN(spent)) return { ok: false, message: "Enter the budget and spending in whole pounds, or leave both empty." };
  const { error } = await supabase.rpc("post_property_update", { p_property_id: id, p_percent: percent, p_delay_months: delay, p_body: text(f, "body"), p_budget: budget, p_spent: spent });
  return error ? { ok: false, message: dbErrorMessage(error) } : { ok: true, message: "Sent. Each lender has been told. You can add photos to it below." };
}

export async function correctPropertyUpdateAction(_prev: FormState, f: FormData): Promise<FormState> {
  const { supabase } = await requireMember("/app/properties");
  const id = f.get("updateId");
  if (!isUuid(id)) return GONE;
  const { error } = await supabase.rpc("correct_property_update", { p_update_id: id, p_body: text(f, "body") });
  return error ? { ok: false, message: dbErrorMessage(error) } : { ok: true, message: "Correction sent to every loan that had the update." };
}

/** Step 1 of 2: the database checks whose update it is, then the server key makes a one-off upload link. */
export async function startUpdatePhotoAction(updateId: string, caption: string, size: number): Promise<PhotoStart> {
  if (!isUuid(updateId)) return { ok: false, message: "We could not find that update." };
  const { supabase } = await requireMember("/app/properties");
  const admin = createAdminClient();
  if (!admin) return { ok: false, message: PHOTOS_NOT_SET_UP };
  const { data, error } = await supabase.rpc("add_property_photo", { p_update_id: updateId, p_caption: String(caption), p_size: Number(size) });
  const row = data?.[0];
  if (error || !row) return { ok: false, message: dbErrorMessage(error) };
  const signed = await admin.storage.from(PHOTO_BUCKET).createSignedUploadUrl(row.storage_path);
  if (signed.error) {
    await supabase.rpc("remove_property_photo", { p_picture_id: row.picture_id });
    return { ok: false, message: "The upload could not be started. Please try again." };
  }
  return { ok: true, pictureId: row.picture_id, path: row.storage_path, token: signed.data.token };
}

/** Step 2 of 2: check what was really stored before any lender can see it. */
export async function finishUpdatePhotoAction(pictureId: string): Promise<FormState> {
  if (!isUuid(pictureId)) return GONE;
  const { supabase } = await requireMember("/app/properties");
  const admin = createAdminClient();
  if (!admin) return { ok: false, message: PHOTOS_NOT_SET_UP };
  // Members can read only the photos on their own properties.
  const { data: x } = await supabase.from("property_photos").select("id, storage_path").eq("id", pictureId).is("ready_at", null).is("removed_at", null).maybeSingle();
  if (!x?.storage_path) return GONE;
  const checked = await checkStoredPhoto(admin, x.storage_path);
  if ("problem" in checked) {
    await supabase.rpc("remove_property_photo", { p_picture_id: x.id });
    await admin.storage.from(PHOTO_BUCKET).remove([x.storage_path]);
    return { ok: false, message: checked.problem };
  }
  const { error } = await admin.rpc("property_photo_checked", { p_picture_id: x.id, p_size: checked.size });
  return error ? { ok: false, message: "The photo was stored but could not be checked. Delete it and try again." } : { ok: true, message: "Photo added. Lenders who were sent this update can see it." };
}

export async function deleteUpdatePhotoAction(_prev: FormState, f: FormData): Promise<FormState> {
  const id = f.get("pictureId");
  if (!isUuid(id)) return GONE;
  const { supabase } = await requireMember("/app/properties");
  const { data: path, error } = await supabase.rpc("remove_property_photo", { p_picture_id: id });
  if (error) return { ok: false, message: dbErrorMessage(error) };
  // If this fails, the nightly clean-up deletes the file: the database queued it.
  if (path) await createAdminClient()?.storage.from(PHOTO_BUCKET).remove([path]);
  return { ok: true };
}
