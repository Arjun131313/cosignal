import { LEGAL_PUBLISHED } from "./legal/published";

/** Whether a navigation link points at the page being shown. */
export function isNavActive(href: string, pathname: string): boolean {
  if (href.includes("#")) return false;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Public navigation, on every screen size. Kept outside "use client" files so server components can read it too. */
export const PUBLIC_NAV = [
  { href: "/marketplace", label: "Marketplace" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/for-lenders", label: "For investors" },
  { href: "/for-operators", label: "For operators" },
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
      { href: "/how-it-works", label: "How it works" },
      { href: "/pricing", label: "Pricing" },
      { href: "/launch", label: "Launch news" },
      { href: "/about", label: "About" },
    ],
  },
  {
    title: "Help",
    links: [
      { href: "/support", label: "Help centre" },
      { href: "/contact", label: "Contact" },
      { href: "/account-recovery", label: "Account recovery" },
      { href: "/status", label: "Service status" },
      { href: "/credits", label: "Photo credits" },
    ],
  },
  {
    title: "Guides",
    links: [
      { href: "/for-lenders", label: "For investors" },
      { href: "/guides/investors", label: "Investor guide" },
      { href: "/for-operators", label: "For operators" },
      { href: "/guides/operators", label: "Operator guide" },
      { href: "/risks", label: "The risks of lending" },
    ],
  },
  {
    title: "Trust",
    links: [
      { href: "/trust", label: "Trust Centre" },
      { href: "/verification", label: "What we check" },
      { href: "/complaints", label: "Complaints" },
      { href: "/cookies", label: "Cookies" },
      { href: "/accessibility", label: "Accessibility" },
      ...(LEGAL_PUBLISHED ? [{ href: "/privacy", label: "Privacy notice" }, { href: "/terms", label: "Member terms" }] : []),
    ],
  },
] as const;
