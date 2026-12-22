import { DATA_PATH } from "@/lib/access";
import { BRAND } from "@/lib/brand";
import { exportAsJson, exportAsPage } from "@/lib/data-export";
import { dbErrorMessage } from "@/lib/db-errors";
import { requireMember } from "@/lib/session";

/** The signed-in member's own data as a file. The database decides what is in it and logs each copy. */
export async function GET(request: Request) {
  const { supabase } = await requireMember(DATA_PATH);
  const headers = { "Cache-Control": "private, no-store" };
  if (/prefetch/i.test(`${request.headers.get("purpose") ?? ""} ${request.headers.get("sec-purpose") ?? ""}`)) return new Response(null, { status: 204, headers });
  const { data, error } = await supabase.rpc("export_my_data");
  if (error || !data) return new Response(dbErrorMessage(error), { status: error?.code === "54000" ? 429 : 500, headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" } });
  const json = new URL(request.url).searchParams.get("format") === "json";
  const now = new Date();
  return new Response(json ? exportAsJson(data, now) : exportAsPage(data, now), {
    headers: {
      ...headers,
      "Content-Type": json ? "application/json; charset=utf-8" : "text/html; charset=utf-8",
      "Content-Disposition": `attachment; filename="${BRAND.toLowerCase()}-my-data-${now.toISOString().slice(0, 10)}.${json ? "json" : "html"}"`,
    },
  });
}
