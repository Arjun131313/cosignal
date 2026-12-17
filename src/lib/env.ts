/**
 * Environment helpers. Only NEXT_PUBLIC_* values may reach the browser.
 * Server-only secrets (SUPABASE_SERVICE_ROLE_KEY, COMPANIES_HOUSE_API_KEY)
 * are read in src/lib/supabase/admin.ts and src/lib/companies-house/client.ts,
 * both of which import "server-only".
 */

export type PublicSupabaseConfig = { url: string; key: string };

/**
 * Returns the public Supabase URL and publishable (or legacy anon) key, or
 * null when the app has not been connected to a Supabase project yet.
 * NEXT_PUBLIC_* values must be referenced literally so Next.js can inline them.
 */
export function getPublicSupabaseConfig(): PublicSupabaseConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) return null;
  if (!/^https?:\/\//.test(url)) return null;
  return { url, key };
}

export function isSupabaseConfigured(): boolean {
  return getPublicSupabaseConfig() !== null;
}

export type CompaniesHouseMode = "fixture" | "live";

/**
 * Fixture mode is the default. Live mode needs COMPANIES_HOUSE_MODE=live AND
 * a key. Any other combination falls back to fictional fixtures.
 */
export function resolveCompaniesHouseMode(env: {
  COMPANIES_HOUSE_MODE?: string;
  COMPANIES_HOUSE_API_KEY?: string;
}): CompaniesHouseMode {
  const mode = env.COMPANIES_HOUSE_MODE?.trim().toLowerCase();
  const key = env.COMPANIES_HOUSE_API_KEY?.trim();
  if (mode === "live" && key) return "live";
  return "fixture";
}

/** Absolute site URL used in auth emails. Falls back to the request origin. */
export function siteUrl(fallbackOrigin?: string): string {
  const fromEnv = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  return (fromEnv || fallbackOrigin || "http://localhost:3000").replace(/\/$/, "");
}
