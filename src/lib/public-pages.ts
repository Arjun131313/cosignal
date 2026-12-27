/** Pages search engines may list once the site is public. Real operators and listings are never here: only approved members see them. */
export const PUBLIC_PAGES = [
  "/", "/how-it-works", "/for-lenders", "/for-operators", "/verification", "/trust", "/guides/investors", "/guides/operators", "/risks", "/pricing",
  "/launch", "/about", "/support", "/contact", "/complaints", "/accessibility", "/cookies", "/account-recovery", "/marketplace",
] as const;

/** Off unless somebody turns it on when the site goes live. Read when the site is built. */
export const siteIsPublic = () => process.env.SITE_PUBLIC?.trim() === "on";
