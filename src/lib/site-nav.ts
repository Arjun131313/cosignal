import { LEGAL_PUBLISHED } from "./legal/published";

/**
 * Whether a navigation link points at the page being shown. The marketplace's
 * two tabs share one path, so the tab in the address decides which is lit.
 */
export function isNavActive(href: string, pathname: string, tab: string | null): boolean {
  if (href === "/marketplace") return (pathname === "/marketplace" && tab !== "operators") || pathname.startsWith("/marketplace/developments");
  if (href === "/marketplace?tab=operators") return (pathname === "/marketplace" && tab === "operators") || pathname.startsWith("/marketplace/operators");
  if (href.includes("#")) return false;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Public navigation. Kept outside "use client" files so server components can read it too. */
export const PUBLIC_NAV = [
  { href: "/marketplace", label: "Marketplace" },
  { href: "/marketplace?tab=operators", label: "Operators" },
  { href: "/for-lenders", label: "For investors" },
  { href: "/for-operators", label: "For operators" },
  { href: "/#how", label: "How it works" },
  { href: "/pricing", label: "Pricing" },
] as const;

/** Extra links shown only in the small-screen menu. */
export const MOBILE_EXTRA_NAV = [
  { href: "/demo/join", label: "Try the sign-up checks" },
  { href: "/demo/list", label: "List a development" },
  { href: "/marketplace/investors", label: "Investor profiles" },
  { href: "/demo/introductions", label: "Introductions (simulation)" },
  { href: "/demo/investor", label: "Investor dashboard" },
  { href: "/demo/operator", label: "Operator dashboard" },
  { href: "/demo/admin", label: "Staff console (simulation)" },
  { href: "/demo", label: "Two-key loan record" },
] as const;

export const FOOTER_NAV = [
  {
    title: "Marketplace",
    links: [
      { href: "/marketplace", label: "Developments" },
      { href: "/marketplace?tab=operators", label: "Operators" },
      { href: "/marketplace/investors", label: "Investor profiles" },
      { href: "/marketplace?view=map", label: "Map" },
      { href: "/marketplace/saved", label: "Saved" },
      { href: "/marketplace/compare", label: "Compare" },
    ],
  },
  {
    title: "Try it",
    links: [
      { href: "/demo/join", label: "Sign-up checks" },
      { href: "/demo/list", label: "List a development" },
      { href: "/demo/introductions", label: "Introductions (simulation)" },
      { href: "/demo/investor", label: "Investor dashboard" },
      { href: "/demo/operator", label: "Operator dashboard" },
      { href: "/demo/admin", label: "Staff console (simulation)" },
      { href: "/demo", label: "Two-key loan record" },
      { href: "/sample-profile", label: "Shared track record" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/for-lenders", label: "For investors" },
      { href: "/for-operators", label: "For operators" },
      { href: "/about", label: "About" },
      { href: "/pricing", label: "Pricing" },
      { href: "/trust", label: "Trust Centre" },
      { href: "/support", label: "Support" },
      { href: "/contact", label: "Contact" },
      { href: "/credits", label: "Photo credits" },
      ...(LEGAL_PUBLISHED ? [{ href: "/privacy", label: "Privacy notice" }, { href: "/terms", label: "Member terms" }] : []),
    ],
  },
] as const;
