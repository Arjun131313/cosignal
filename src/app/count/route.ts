import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { getPublicSupabaseConfig } from "@/lib/env";

/**
 * Adds one to a total. Uses a client with no session, so a visit is never tied
 * to a member, and count_visit() accepts only names and sources it knows.
 */
export async function POST(request: Request) {
  const done = new Response(null, { status: 204 });
  const config = getPublicSupabaseConfig();
  if (!config) return done;
  if (!(Number(request.headers.get("content-length")) <= 200)) return done;
  const text = await request.text();
  if (text.length > 200) return done;
  let sent: unknown;
  try {
    sent = JSON.parse(text);
  } catch {
    return done;
  }
  const { name, source } = (sent ?? {}) as Record<string, unknown>;
  if (typeof name !== "string" || typeof source !== "string") return done;
  const supabase = createClient<Database>(config.url, config.key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  await supabase.rpc("count_visit", { p_name: name, p_source: source });
  return done;
}
