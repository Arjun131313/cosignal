import "server-only";
import { NextResponse } from "next/server";
import { isUuid } from "./ids";
import { requireMember } from "./session";
import { createAdminClient } from "./supabase/admin";

/**
 * Open one file from the document room. open_listing_file() decides whether
 * this person may, and writes the view log. Only then does the server key make
 * a link, which lasts one minute. ?read shows it in the browser instead of saving it.
 */
export async function openFile(request: Request, id: string, area: "/app/introductions" | "/admin/listings"): Promise<NextResponse> {
  const { supabase } = await requireMember(area);
  const headers = { "cache-control": "private, no-store" };
  const missing = () => new NextResponse("We could not open that file. It may have been removed, or the introduction may have ended.", { status: 404, headers });
  // Never on a prefetch, which would log a view nobody made.
  if (!isUuid(id) || /prefetch/i.test(`${request.headers.get("purpose") ?? ""} ${request.headers.get("sec-purpose") ?? ""}`)) return missing();
  const admin = createAdminClient();
  if (!admin) return new NextResponse("Files are not set up on this site yet.", { status: 503, headers });
  const { data: path, error } = await supabase.rpc("open_listing_file", { p_file_id: id });
  if (error || !path) return missing();
  const { data: link } = await admin.storage.from("listing-files").createSignedUrl(path, 60, new URL(request.url).searchParams.has("read") ? {} : { download: `${id}.pdf` });
  return link ? NextResponse.redirect(link.signedUrl, { status: 303, headers }) : missing();
}
