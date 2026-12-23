import { LEGAL_PUBLISHED } from "./legal/published";

/** Whether a navigation link points at the page being shown. */
export function isNavActive(href: string, pathname: string): boolean {
  if (href.includes("#")) return false;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Public navigation, on every screen size. Kept outside "use client" files so server components can read it too. */
export const PUBLIC_NAV = [
  { href: "/#how", label: "How it works" },
  { href: "/for-lenders", label: "For investors" },
  { href: "/for-operators", label: "For operators" },
  { href: "/marketplace", label: "Marketplace" },
  { href: "/pricing", label: "Pricing" },
] as const;

/** The one thing a visitor without an invitation can do. */
export const TRY_DEMO = { href: "/demo", label: "Try the demo" } as const;

export const FOOTER_NAV = [
  {
    title: "Look around",
    links: [
      TRY_DEMO,
      { href: "/marketplace", label: "Marketplace" },
      { href: "/for-lenders", label: "For investors" },
      { href: "/for-operators", label: "For operators" },
      { href: "/pricing", label: "Pricing" },
    ],
  },
  {
    title: "About us",
    links: [
      { href: "/about", label: "About" },
      { href: "/trust", label: "Trust Centre" },
      { href: "/support", label: "Support" },
      { href: "/contact", label: "Contact" },
      { href: "/credits", label: "Photo credits" },
      ...(LEGAL_PUBLISHED ? [{ href: "/privacy", label: "Privacy notice" }, { href: "/terms", label: "Member terms" }] : []),
    ],
  },
] as const;
