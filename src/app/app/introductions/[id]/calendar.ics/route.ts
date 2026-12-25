import type { NextRequest } from "next/server";
import { BRAND } from "@/lib/brand";
import { siteUrl } from "@/lib/env";
import { isUuid } from "@/lib/ids";
import { meetingCalendar } from "@/lib/member-introductions";
import { requireMember } from "@/lib/session";

/** Downloads one agreed meeting as a calendar file. The database shows a meeting to its two sides only. */
export async function GET(request: NextRequest, { params }: RouteContext<"/app/introductions/[id]/calendar.ics">) {
  const { id } = await params;
  const meeting = request.nextUrl.searchParams.get("meeting");
  if (!isUuid(id) || !isUuid(meeting)) return new Response("Not found", { status: 404 });
  const { supabase } = await requireMember(`/app/introductions/${id}`);
  const { data: m } = await supabase.from("introduction_meetings").select("*").eq("id", meeting).eq("introduction_id", id).eq("status", "accepted").maybeSingle();
  if (!m) return new Response("Not found", { status: 404 });
  return new Response(meetingCalendar(m, BRAND, `${siteUrl(request.nextUrl.origin)}/app/introductions/${id}`, new Date()), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${BRAND.toLowerCase()}-meeting.ics"`,
      "Cache-Control": "private, no-store",
    },
  });
}
