import { dbErrorMessage } from "@/lib/db-errors";
import { listAsCsv } from "@/lib/email-list";
import { requireMember } from "@/lib/session";

/** The whole email list as a file. The database checks staff and two-step sign-in, and logs each copy. */
export async function GET(request: Request) {
  const { supabase } = await requireMember("/admin/email-list");
  const headers = { "Cache-Control": "private, no-store" };
  if (/prefetch/i.test(`${request.headers.get("purpose") ?? ""} ${request.headers.get("sec-purpose") ?? ""}`)) return new Response(null, { status: 204, headers });
  const { data, error } = await supabase.rpc("export_pilot_list");
  if (error || !data) return new Response(dbErrorMessage(error), { status: 500, headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" } });
  return new Response(listAsCsv(data), {
    headers: { ...headers, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="email-list-${new Date().toISOString().slice(0, 10)}.csv"` },
  });
}
