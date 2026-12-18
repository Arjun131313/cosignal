import { BRAND } from "@/lib/brand";
import { repaymentCalendar } from "@/lib/repayments";
import { requireMember } from "@/lib/session";

/**
 * Downloads the signed-in member's open repayment dates as a calendar file.
 * Only works while signed in (no shareable feed), so loan names never sit
 * behind a guessable address.
 */
export async function GET() {
  const { supabase } = await requireMember("/app/repayments");
  const { data } = await supabase.rpc("my_repayments");
  const body = repaymentCalendar(data ?? [], BRAND, new Date());
  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${BRAND.toLowerCase()}-repayments.ics"`,
      "Cache-Control": "private, no-store",
    },
  });
}
