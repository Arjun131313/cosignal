import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../database.types";
import { getPublicSupabaseConfig } from "../env";

/**
 * Service-role client. Bypasses row level security, so it is used ONLY on the
 * server for writes members must not be able to make themselves (every insert
 * and update to companies and company_officers, and verification_checks rows).
 * Never import from a Client Component.
 */
export function createAdminClient() {
  const config = getPublicSupabaseConfig();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!config || !serviceKey) return null;
  return createClient<Database>(config.url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
