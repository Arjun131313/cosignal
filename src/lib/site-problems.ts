import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, SiteProblemKind } from "./database.types";

const KIND: Record<string, SiteProblemKind> = { render: "page", route: "link", action: "action", proxy: "page" };

/**
 * What staff are told about a server failure: the kind of page (its file path
 * such as /app/deals/[id], never the address with an id in it) and the
 * reference the visitor was shown. Not the error's own words, which can hold
 * personal data; those stay in the hosting log beside the same reference.
 */
export function problemFrom(error: unknown, context: { routePath: string; routeType: string }): { p_route: string; p_reference: string; p_kind: SiteProblemKind } {
  const digest = typeof error === "object" && error !== null && "digest" in error ? String(error.digest) : "";
  const route = context.routePath.replace(/\/\([^/]+\)/g, "").replace(/\/(page|route)$/, "") || "/";
  return { p_route: route.slice(0, 200), p_reference: /^[\w@-]{1,40}$/.test(digest) ? digest : "none", p_kind: KIND[context.routeType] ?? "page" };
}

/** Never throws and never waits long: recording a failure must not cause another. */
export async function recordProblem(admin: SupabaseClient<Database> | null, problem: ReturnType<typeof problemFrom>): Promise<void> {
  if (!admin) return;
  try {
    await admin.rpc("record_site_problem", problem).abortSignal(AbortSignal.timeout(3000));
  } catch {
    // The hosting log already has the failure itself.
  }
}

/**
 * One failed page is reported twice: once when it is worked out and again when
 * it is drawn, a moment later with the same reference. Only the first counts.
 */
export function onceOnly(forMs = 2000) {
  const seen = new Map<string, number>();
  return (reference: string, source: string | undefined, now = Date.now()): boolean => {
    for (const [r, at] of seen) if (now - at > forMs) seen.delete(r);
    if (source === "server-rendering" && seen.has(reference)) return false;
    seen.set(reference, now);
    return true;
  };
}
