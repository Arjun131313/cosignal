/** Public navigation. Kept outside "use client" files so server components can read it too. */
export const PUBLIC_NAV = [
  { href: "/marketplace", label: "Marketplace" },
  { href: "/marketplace?tab=operators", label: "Operators" },
  { href: "/for-lenders", label: "For investors" },
  { href: "/for-operators", label: "For operators" },
  { href: "/#how", label: "How it works" },
  { href: "/pricing", label: "Pricing" },
] as const;

export const FOOTER_NAV = [
  {
    title: "Marketplace",
    links: [
      { href: "/marketplace", label: "Developments" },
      { href: "/marketplace?tab=operators", label: "Operators" },
      { href: "/marketplace?view=map", label: "Map" },
      { href: "/marketplace/saved", label: "Saved" },
      { href: "/marketplace/compare", label: "Compare" },
    ],
  },
  {
    title: "Try it",
    links: [
      { href: "/demo/investor", label: "Investor dashboard" },
      { href: "/demo/operator", label: "Operator dashboard" },
      { href: "/demo", label: "Two-key loan record" },
      { href: "/sample-profile", label: "Shared track record" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/for-lenders", label: "For investors" },
      { href: "/for-operators", label: "For operators" },
      { href: "/pricing", label: "Pricing" },
      { href: "/#checks", label: "What our checks mean" },
      { href: "/credits", label: "Photo credits" },
    ],
  },
] as const;
