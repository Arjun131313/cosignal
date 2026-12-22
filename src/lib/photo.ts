import "server-only";
import { isUuid } from "@/lib/ids";
import { requireMember } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * One photo of a past project. open_project_picture() decides whether this
 * person may see it; only then does the server key read it from the private
 * store. Sent through this page, so the browser never talks to the store.
 */
export async function openPhoto(id: string, signedInFor: string): Promise<Response> {
  const { supabase } = await requireMember(signedInFor);
  const missing = () => new Response("Photo not found.", { status: 404, headers: { "cache-control": "private, no-store" } });
  const admin = createAdminClient();
  if (!isUuid(id) || !admin) return missing();
  const { data: path } = await supabase.rpc("open_project_picture", { p_picture_id: id });
  if (!path) return missing();
  const { data } = await admin.storage.from("project-photos").download(path);
  if (!data) return missing();
  return new Response(data, { headers: { "content-type": "image/jpeg", "content-disposition": "inline", "cache-control": "private, no-store" } });
}
