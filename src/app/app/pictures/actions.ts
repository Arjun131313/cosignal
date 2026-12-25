"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ShowcaseKind } from "@/lib/database.types";
import { dbErrorMessage } from "@/lib/db-errors";
import { isUuid } from "@/lib/ids";
import { PHOTO_BUCKET, PHOTOS_NOT_SET_UP, checkStoredPhoto } from "@/lib/photo-store";
import { requireMember } from "@/lib/session";
import { PROFILE_PICTURES } from "@/lib/showcase";
import { createAdminClient } from "@/lib/supabase/admin";
import type { FormState } from "@/lib/validation";
import type { PhotoStart } from "@/components/building-photos";

const NOT_FOUND = { ok: false, message: "We could not find that photo." };

/** Step 1 of 2. `owner` is "portrait", "logo" or "cover", or the id of the member's own listing. add_operator_picture() checks it. */
export async function startPictureAction(owner: string, caption: string, size: number): Promise<PhotoStart> {
  const listing = isUuid(owner) ? owner : null;
  const kind: ShowcaseKind | undefined = listing ? "listing" : PROFILE_PICTURES.find((p) => p.kind === owner)?.kind;
  if (!kind) return { ok: false, message: "Choose what the picture is for." };
  const { supabase } = await requireMember(listing ? `/app/listings/${listing}` : "/app/profile");
  const admin = createAdminClient();
  if (!admin) return { ok: false, message: PHOTOS_NOT_SET_UP };
  const { data, error } = await supabase.rpc("add_operator_picture", { p_kind: kind, p_listing_id: listing, p_caption: String(caption), p_size: Number(size) });
  const row = data?.[0];
  if (error || !row) return { ok: false, message: dbErrorMessage(error) };
  const signed = await admin.storage.from(PHOTO_BUCKET).createSignedUploadUrl(row.storage_path);
  if (signed.error) {
    await supabase.rpc("remove_operator_picture", { p_picture_id: row.picture_id });
    return { ok: false, message: "The upload could not be started. Please try again." };
  }
  return { ok: true, pictureId: row.picture_id, path: row.storage_path, token: signed.data.token };
}

/** Step 2 of 2. Reads what was really stored: a JPEG with nothing hidden inside. Anything else is deleted. */
export async function finishPictureAction(pictureId: string): Promise<FormState> {
  const { supabase, ctx } = await requireMember("/app/profile");
  const admin = createAdminClient();
  if (!admin) return { ok: false, message: PHOTOS_NOT_SET_UP };
  if (!isUuid(pictureId)) return NOT_FOUND;
  const { data: x } = await supabase.from("operator_pictures").select("id, listing_id, storage_path").eq("id", pictureId).eq("operator_id", ctx.userId).is("ready_at", null).maybeSingle();
  if (!x) return NOT_FOUND;
  const checked = await checkStoredPhoto(admin, x.storage_path);
  const { data: shown } = "problem" in checked ? { data: false } : await admin.rpc("operator_picture_checked", { p_picture_id: x.id, p_size: checked.size });
  revalidatePath(x.listing_id ? `/app/listings/${x.listing_id}` : "/app/profile");
  if (shown) return { ok: true, message: "Photo added." };
  await remove(supabase, x.id);
  return { ok: false, message: "problem" in checked ? checked.problem : "The photo could not be added. If you have sent the listing for checks, call it back first." };
}

/** The database hides it at once and queues the file, so if deleting it now fails the nightly clean-up does it. */
async function remove(supabase: Awaited<ReturnType<typeof requireMember>>["supabase"], pictureId: string): Promise<string | null> {
  const { data: path, error } = await supabase.rpc("remove_operator_picture", { p_picture_id: pictureId });
  if (error) return dbErrorMessage(error);
  await createAdminClient()?.storage.from(PHOTO_BUCKET).remove([path]);
  return null;
}

export async function deletePictureAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const pictureId = formData.get("pictureId");
  if (!isUuid(pictureId)) return NOT_FOUND;
  const { supabase } = await requireMember("/app/profile");
  const problem = await remove(supabase, pictureId);
  return problem ? { ok: false, message: problem } : { ok: true };
}

export async function chooseAddressAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireMember("/app/profile");
  const { error } = await supabase.rpc("set_operator_address", { p_address: String(formData.get("address") ?? "") });
  revalidatePath("/app/profile");
  return error ? { ok: false, message: dbErrorMessage(error) } : { ok: true, message: "Saved. Any address you used before still leads to your profile." };
}

/** report_operator() checks that the reader can see the profile, copies its introduction for staff and logs it. */
export async function reportOperatorAction(formData: FormData): Promise<void> {
  const id = formData.get("operatorId");
  if (!isUuid(id)) redirect("/app");
  const { supabase } = await requireMember(`/operators/${id}`);
  const { error } = await supabase.rpc("report_operator", { p_operator_id: id, p_reason: String(formData.get("reason") ?? "") });
  redirect(`/operators/${id}?profile=${error ? "failed" : "reported"}#report`);
}
