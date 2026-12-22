import { BRAND } from "@/lib/brand";
import { parseTaxYear, taxYear, yearCsv, yearSummary } from "@/lib/lending";
import { requireMember } from "@/lib/session";
import { loadLending } from "../../data";

/** One tax year of the signed-in investor's own payment notes, as a spreadsheet file. */
export async function GET(request: Request) {
  const { supabase } = await requireMember("/app/lending/summary");
  const headers = { "Cache-Control": "private, no-store" };
  const year = parseTaxYear(new URL(request.url).searchParams.get("year"), taxYear(new Date().toISOString().slice(0, 10)));
  const { failed, receipts, about } = await loadLending(supabase);
  if (failed) return new Response("Your summary could not be loaded. Please try again.", { status: 500, headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" } });
  return new Response(yearCsv(yearSummary(receipts, year, about)), {
    headers: { ...headers, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${BRAND.toLowerCase()}-lending-${year}-${year + 1}.csv"` },
  });
}
