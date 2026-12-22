import "server-only";
import { MAX_PHOTO_BYTES, cleanJpeg } from "@/lib/past-projects";
import type { createAdminClient } from "@/lib/supabase/admin";

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

export const PHOTO_BUCKET = "project-photos";
export const PHOTOS_NOT_SET_UP = "Photos are not set up on this site yet.";

/** What was really stored: a JPEG with no hidden details, or not. Call only after the database has said whose photo it is. */
export async function checkStoredPhoto(admin: Admin, path: string): Promise<{ size: number } | { problem: string }> {
  const { data: stored } = await admin.storage.from(PHOTO_BUCKET).download(path);
  if (!stored) return { problem: "The upload did not finish. Please try again." };
  const bytes = stored.size <= MAX_PHOTO_BYTES ? new Uint8Array(await stored.arrayBuffer()) : null;
  const clean = bytes && cleanJpeg(bytes);
  if (!bytes || !clean || clean.length !== bytes.length) return { problem: "We could not read that photo, so it was deleted. Try saving it as a JPEG first." };
  return { size: bytes.length };
}
