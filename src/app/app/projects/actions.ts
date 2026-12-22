"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { dbErrorMessage } from "@/lib/db-errors";
import { isUuid } from "@/lib/ids";
import { MAX_PHOTO_BYTES, PROJECT_FORM_FIELDS, cleanJpeg, parseProjectForm } from "@/lib/past-projects";
import { requireMember } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import type { FormState } from "@/lib/validation";

const BUCKET = "project-photos";
const NOT_SET_UP = "Photos are not set up on this site yet.";

/** Save a draft, add it to the profile, or correct one already added. save_past_project() decides which is allowed. */
export async function saveProjectAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const rawId = formData.get("projectId");
  const id = isUuid(rawId) ? rawId : null;
  const { supabase, ctx } = await requireMember(id ? `/app/projects/${id}` : "/app/projects/new");
  if (!ctx.roles.includes("operator")) return { ok: false, message: "Only operators can add past projects." };
  const adding = formData.get("intent") === "add";
  const values = { ...Object.fromEntries(PROJECT_FORM_FIELDS.map((k) => [k, String(formData.get(k) ?? "")])), problems: formData.getAll("problems").join(",") };
  const { row, errors } = parseProjectForm(formData, new Date().toISOString().slice(0, 10), (adding || formData.get("added") === "yes") && formData.get("wordingRemoved") !== "yes");
  if (adding && formData.get("accurate") !== "on") errors.accurate = ["Tick the box to add this to your profile."];
  if (Object.keys(errors).length) return { ok: false, message: "Nothing was saved. Please fix the highlighted fields.", fieldErrors: errors, values };
  const { data, error } = await supabase.rpc("save_past_project", { p_id: id, p_fields: row, p_add: adding });
  if (error || !data) return { ok: false, message: dbErrorMessage(error), values };
  revalidatePath("/app/projects");
  return { ok: true, message: "Saved.", redirectTo: `/app/projects/${data}?saved=1`, values };
}

export async function deleteProjectDraftAction(formData: FormData): Promise<void> {
  const id = formData.get("projectId");
  if (!isUuid(id)) redirect("/app/projects");
  const { supabase } = await requireMember(`/app/projects/${id}`);
  // Its photos go too: the database queues the stored files for the nightly clean-up.
  const { data: photos } = await supabase.from("past_project_pictures").select("storage_path").eq("project_id", id);
  const { error } = await supabase.rpc("delete_project_draft", { p_project_id: id });
  if (error) redirect(`/app/projects/${id}?error=1`);
  if (photos?.length) await createAdminClient()?.storage.from(BUCKET).remove(photos.map((p) => p.storage_path));
  revalidatePath("/app/projects");
  redirect("/app/projects");
}

type Start = { ok: true; pictureId: string; path: string; token: string } | { ok: false; message: string };

/** Step 1 of 2. The database checks this is the member's own project, then the server key makes a one-off upload link. */
export async function startPhotoAction(projectId: string, caption: string, size: number): Promise<Start> {
  if (!isUuid(projectId)) return { ok: false, message: "Save the project first." };
  const { supabase } = await requireMember(`/app/projects/${projectId}`);
  const admin = createAdminClient();
  if (!admin) return { ok: false, message: NOT_SET_UP };
  const { data, error } = await supabase.rpc("add_project_picture", { p_project_id: projectId, p_caption: String(caption), p_size: Number(size) });
  const row = data?.[0];
  if (error || !row) return { ok: false, message: dbErrorMessage(error) };
  const signed = await admin.storage.from(BUCKET).createSignedUploadUrl(row.storage_path);
  if (signed.error) {
    await supabase.rpc("remove_project_picture", { p_picture_id: row.picture_id });
    return { ok: false, message: "The upload could not be started. Please try again." };
  }
  return { ok: true, pictureId: row.picture_id, path: row.storage_path, token: signed.data.token };
}

/** Step 2 of 2. Check what was really stored: a JPEG with no hidden details. Anything else is deleted. */
export async function finishPhotoAction(pictureId: string): Promise<FormState> {
  if (!isUuid(pictureId)) return { ok: false, message: "We could not find that photo." };
  const { supabase, ctx } = await requireMember("/app/projects");
  const admin = createAdminClient();
  if (!admin) return { ok: false, message: NOT_SET_UP };
  const { data: x } = await supabase.from("past_project_pictures").select("id, project_id, storage_path").eq("id", pictureId).is("ready_at", null).maybeSingle();
  const { data: own } = x ? await supabase.from("past_projects").select("id").eq("id", x.project_id).eq("operator_id", ctx.userId).maybeSingle() : { data: null };
  if (!x || !own) return { ok: false, message: "We could not find that photo." };
  const { data: stored } = await admin.storage.from(BUCKET).download(x.storage_path);
  const bytes = stored && stored.size <= MAX_PHOTO_BYTES ? new Uint8Array(await stored.arrayBuffer()) : null;
  const clean = bytes && cleanJpeg(bytes);
  revalidatePath(`/app/projects/${x.project_id}`);
  if (!bytes || !clean || clean.length !== bytes.length) {
    await removePhoto(supabase, admin, x.id);
    return { ok: false, message: stored ? "We could not read that photo, so it was deleted. Try saving it as a JPEG first." : "The upload did not finish. Please try again." };
  }
  const { error } = await admin.rpc("project_picture_checked", { p_picture_id: x.id, p_size: bytes.length });
  return error ? { ok: false, message: "The photo was stored but could not be checked. Delete it and try again." } : { ok: true, message: "Photo added." };
}

type Member = Awaited<ReturnType<typeof requireMember>>["supabase"];
type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

/** The database hides it at once and queues the file, so if deleting it now fails the nightly clean-up does it. */
async function removePhoto(supabase: Member, admin: Admin | null, pictureId: string): Promise<string | null> {
  const { data: path, error } = await supabase.rpc("remove_project_picture", { p_picture_id: pictureId });
  if (error) return dbErrorMessage(error);
  await admin?.storage.from(BUCKET).remove([path]);
  return null;
}

export async function deletePhotoAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const pictureId = formData.get("pictureId");
  if (!isUuid(pictureId)) return { ok: false, message: "We could not find that photo." };
  const { supabase } = await requireMember("/app/projects");
  const problem = await removePhoto(supabase, createAdminClient(), pictureId);
  return problem ? { ok: false, message: problem } : { ok: true };
}
