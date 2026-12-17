"use client";
import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "../database.types";
import { getPublicSupabaseConfig } from "../env";

/** Browser client (publishable key only). Returns null when Supabase is not configured. */
export function createBrowserSupabase() {
  const config = getPublicSupabaseConfig();
  if (!config) return null;
  return createBrowserClient<Database>(config.url, config.key);
}
