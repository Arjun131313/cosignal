import { type NextRequest, NextResponse } from "next/server";
import { updateSession } from "./lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  // Closes the whole site while something is being fixed. Set MAINTENANCE=on and redeploy.
  if (process.env.MAINTENANCE?.trim() === "on") {
    return NextResponse.rewrite(new URL("/unavailable", request.url), { status: 503, headers: { "retry-after": "3600", "cache-control": "no-store" } });
  }
  return updateSession(request);
}

export const config = {
  matcher: [
    // Everything except static files, image optimisation and common assets.
    "/((?!_next/static|_next/image|favicon.ico|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
