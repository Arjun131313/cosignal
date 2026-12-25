/**
 * Counting visitors without knowing who they are: one page name and one of five
 * words for where they came from. No cookie, address, device or link. Off until
 * the site is public and the `visitor_counts` switch is on.
 */
const PAGES: Record<string, string> = {
  "/": "home",
  "/for-lenders": "for_investors",
  "/for-operators": "for_operators",
  "/pricing": "pricing",
  "/marketplace": "marketplace",
  "/support": "help",
  "/request-invitation": "apply_opened",
  "/sign-up": "sign_up_opened",
};
export const visitName = (path: string): string | null => PAGES[path] ?? null;

const SEARCH = /(^|\.)(google|bing|duckduckgo|ecosia|yahoo|qwant|startpage|brave)\./;
const SOCIAL = /(^|\.)(facebook|instagram|linkedin|lnkd|twitter|x|t|youtube|tiktok|reddit|whatsapp|threads)\.(com|co|in|net)$/;

/** Worked out in the visitor's own browser, so the address they came from is never sent to us. */
export function visitSource(referrer: string, ownHost: string): string {
  let host: string;
  try {
    host = new URL(referrer).hostname.toLowerCase();
  } catch {
    return "direct";
  }
  if (host === ownHost) return "this_site";
  return SEARCH.test(host) ? "search_engine" : SOCIAL.test(host) ? "social" : "other_site";
}
