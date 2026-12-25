"use server";

import { revalidatePath } from "next/cache";
import { dbErrorMessage } from "@/lib/db-errors";
import { isUuid } from "@/lib/ids";
import { FILE_KINDS, fileProblem, looksLikePdf } from "@/lib/member-introductions";
import { requireMember } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import type { FormState } from "@/lib/validation";

const BUCKET = "listing-files";
const NOT_SET_UP = "Files are not set up on this site yet.";

/** What the operator says about a paper. The database checks each part again. */
export type PaperDetails = { madeBy: string; datedOn: string; expiresOn: string; replaces: string; onRequest: boolean };
type Start = { ok: true; fileId: string; path: string; token: string } | { ok: false; message: string };

/**
 * Step 1 of 2. The database checks this is the member's own listing and that
 * it is being edited, then the server key makes a one-off upload link, so the
 * file goes straight to the private store and not through our pages.
 */
export async function startUploadAction(listingId: string, kind: string, name: string, size: number, about: PaperDetails): Promise<Start> {
  if (!isUuid(listingId)) return { ok: false, message: "Save the draft first." };
  const { supabase } = await requireMember(`/app/listings/${listingId}`);
  const problem = fileProblem({ name: String(name), size: Number(size) });
  if (problem) return { ok: false, message: problem };
  if (!(FILE_KINDS as readonly string[]).includes(kind)) return { ok: false, message: "Choose what kind of file this is." };
  const admin = createAdminClient();
  if (!admin) return { ok: false, message: NOT_SET_UP };
  const { data, error } = await supabase.rpc("add_listing_file", {
    p_listing_id: listingId,
    p_kind: kind,
    p_name: name,
    p_size: size,
    p_made_by: String(about?.madeBy ?? ""),
    p_dated_on: about?.datedOn || null,
    p_expires_on: about?.expiresOn || null,
    p_replaces: isUuid(about?.replaces) ? about.replaces : null,
    p_on_request: about?.onRequest === true,
  });
  const row = data?.[0];
  if (error || !row) return { ok: false, message: dbErrorMessage(error) };
  const signed = await admin.storage.from(BUCKET).createSignedUploadUrl(row.storage_path);
  if (signed.error) return { ok: false, message: "The upload could not be started. Please try again." };
  return { ok: true, fileId: row.file_id, path: row.storage_path, token: signed.data.token };
}

/** Step 2 of 2. Check what was really stored before anyone else can open it. */
export async function finishUploadAction(fileId: string): Promise<FormState> {
  if (!isUuid(fileId)) return { ok: false, message: "We could not find that file." };
  const { supabase, ctx } = await requireMember("/app/listings");
  const admin = createAdminClient();
  if (!admin) return { ok: false, message: NOT_SET_UP };
  // Read as the member: only the owner of the listing (or staff) gets a row.
  const { data: f } = await supabase.from("listing_files").select("id, listing_id, storage_path").eq("id", fileId).is("ready_at", null).is("removed_at", null).maybeSingle();
  const { data: own } = f ? await supabase.from("listings").select("id").eq("id", f.listing_id).eq("operator_id", ctx.userId).maybeSingle() : { data: null };
  if (!f || !own) return { ok: false, message: "We could not find that file." };
  const { data: stored } = await admin.storage.from(BUCKET).download(f.storage_path);
  const problem = stored ? fileProblem({ name: "x.pdf", size: stored.size }) : "The upload did not finish.";
  if (problem || !looksLikePdf(new Uint8Array(await stored!.slice(0, 5).arrayBuffer()))) {
    await deleteFile(supabase, admin, f.id);
    revalidatePath(`/app/listings/${f.listing_id}`);
    return { ok: false, message: problem ?? "That is not a PDF, so it was deleted." };
  }
  const { error } = await admin.rpc("listing_file_checked", { p_file_id: f.id, p_size: stored!.size });
  revalidatePath(`/app/listings/${f.listing_id}`);
  return error ? { ok: false, message: "The file was stored but could not be checked. Delete it and try again." } : { ok: true, message: "Added." };
}

type Member = Awaited<ReturnType<typeof requireMember>>["supabase"];
type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

async function deleteFile(supabase: Member, admin: Admin, fileId: string): Promise<string | null> {
  const { data: path, error } = await supabase.rpc("remove_listing_file", { p_file_id: fileId });
  if (error) return dbErrorMessage(error);
  const gone = await admin.storage.from(BUCKET).remove([path]);
  const marked = gone.error ? gone : await admin.rpc("listing_file_purged", { p_file_id: fileId });
  return marked.error ? "The file is hidden, but the stored copy could not be deleted. Press Delete again in a few minutes." : null;
}

export async function deleteFileAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const fileId = formData.get("fileId");
  const listingId = formData.get("listingId");
  if (!isUuid(fileId) || !isUuid(listingId)) return { ok: false, message: "We could not find that file." };
  const { supabase } = await requireMember(`/app/listings/${listingId}`);
  const admin = createAdminClient();
  if (!admin) return { ok: false, message: NOT_SET_UP };
  const problem = await deleteFile(supabase, admin, fileId);
  revalidatePath(`/app/listings/${listingId}`);
  return problem ? { ok: false, message: problem } : { ok: true };
}
