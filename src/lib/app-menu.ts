import type { AppNavGroup, AppNavItem } from "@/components/app-frame";

export type MemberSection = AppNavItem & {
  /** Pages in this section, shown as tabs at the top of each of them. A section with one page has no tabs. */
  pages: { href: string; label: string }[];
  /** Only listed in the menu while the feature is open to this member. The pages still work by address. */
  finding?: true;
};

/**
 * The member area as a handful of places, each with its own tabs. The menu
 * shows the places only, so nobody has to choose between twenty links.
 */
export function memberSections({ operator, investor }: { operator: boolean; investor: boolean }): MemberSection[] {
  const when = <T,>(show: boolean, ...items: T[]) => (show ? items : []);
  const either = operator || investor;
  return [
    { href: "/app", label: "Home", icon: "dashboard", pages: [] },
    ...when<MemberSection>(either, {
      href: "/app/deals",
      label: "Loans",
      icon: "loans",
      pages: [
        { href: "/app/deals", label: "Your loans" },
        { href: "/app/repayments", label: "Repayment dates" },
        ...when(operator, { href: "/app/monthly-updates", label: "Monthly updates" }),
        ...when(investor, { href: "/app/lending", label: "My lending" }),
        { href: "/app/past-loans", label: "Past loans" },
      ],
    }),
    ...when<MemberSection>(operator, { href: "/app/properties", label: "Properties", icon: "properties", pages: [] }),
    ...when<MemberSection>(operator, {
      href: "/app/track-record",
      label: "Track record",
      icon: "trackRecord",
      pages: [
        { href: "/app/track-record", label: "Your record" },
        { href: "/app/projects", label: "Past projects" },
        { href: "/app/company", label: "Your business" },
      ],
    }),
    ...when<MemberSection>(either, {
      href: operator ? "/app/listings" : "/app/discover",
      label: operator && investor ? "Find people" : operator ? "Find investors" : "Find projects",
      icon: "introductions",
      finding: true,
      pages: [
        ...when(operator, { href: "/app/listings", label: "Your listings" }, { href: "/app/investors", label: "Investors" }, { href: "/app/contacts", label: "My investors" }),
        ...when(investor, { href: "/app/discover", label: "Projects" }, { href: "/app/discover/operators", label: "Operators" }, { href: "/app/saved", label: "Saved" }),
        { href: "/app/introductions", label: "Introductions" },
      ],
    }),
    {
      href: "/app/profile",
      label: "Account",
      icon: "profile",
      pages: [
        { href: "/app/profile", label: "Your details" },
        ...when(either, { href: "/app/verification", label: "Your checks" }),
        ...when(investor, { href: "/app/questions", label: "About you as an investor" }, { href: "/app/preferences", label: "What you look for" }),
        ...when(operator, { href: "/app/account/membership", label: "Membership" }),
        { href: "/app/account/emails", label: "Emails and alerts" },
        { href: "/app/account/security", label: "Security" },
        { href: "/app/account/data", label: "Your data" },
      ],
    },
    { href: "/app/help", label: "Help", icon: "help", pages: [] },
  ];
}

/** The member menu: one link for each section, plus notifications. */
export function memberMenu({ operator, investor, finding, unread }: { operator: boolean; investor: boolean; finding: boolean; unread: number }): AppNavGroup[] {
  const items: AppNavItem[] = memberSections({ operator, investor })
    .filter((s) => finding || !s.finding)
    .map(({ href, label, icon, pages }) => ({ href, label, icon, also: pages.map((p) => p.href) }));
  items.splice(1, 0, { href: "/app/notifications", label: "Notifications", icon: "notifications", badge: unread ? (unread > 99 ? "99+" : String(unread)) : undefined });
  return [{ items }];
}

/** The tabs for a page, or none. Only the pages themselves have tabs, not one loan or one project inside them. */
export function sectionTabs(sections: readonly Pick<MemberSection, "pages">[], pathname: string) {
  const here = sections.find((s) => s.pages.some((p) => p.href === pathname));
  return here && here.pages.length > 1 ? here.pages : null;
}

/** All that support staff can open: questions, contact messages and their own sign-in. */
export const SUPPORT_PAGES = ["/admin", "/admin/help", "/admin/messages"] as const;

/** Every staff page. The activity log is for administrators only, as the page itself also checks. */
export function staffMenu(admin: boolean, supportOnly = false): AppNavGroup[] {
  if (supportOnly)
    return [
      {
        items: [
          { href: "/admin", label: "Staff console", icon: "dashboard" },
          { href: "/admin/help", label: "Questions and complaints", icon: "help" },
          { href: "/admin/messages", label: "Contact form messages", icon: "messages" },
          { href: "/app/account/security", label: "Security", icon: "security" },
        ],
      },
    ];
  return [
    { items: [{ href: "/admin", label: "Staff console", icon: "dashboard" }] },
    {
      title: "To answer",
      items: [
        { href: "/admin/applications", label: "Applications", icon: "profile" },
        { href: "/admin/help", label: "Questions and complaints", icon: "help" },
        { href: "/admin/messages", label: "Contact form messages", icon: "messages" },
        { href: "/admin/reports", label: "Reports from members", icon: "reports" },
        { href: "/admin/listings", label: "Listings to check", icon: "listings" },
        { href: "/admin/integrity", label: "Track record reviews", icon: "reviews" },
        { href: "/admin/loans", label: "Disputed loans", icon: "loans" },
        { href: "/admin/companies", label: "Company letters", icon: "company" },
      ],
    },
    {
      title: "People",
      items: [
        { href: "/admin/members", label: "Members", icon: "profile" },
        { href: "/admin/invites", label: "Early access", icon: "invites" },
        { href: "/admin/email-list", label: "Email list", icon: "messages" },
        { href: "/admin/memberships", label: "Memberships", icon: "retention" },
      ],
    },
    {
      title: "Running the site",
      items: [
        { href: "/admin/numbers", label: "Numbers", icon: "trackRecord" },
        { href: "/admin/problems", label: "Site problems", icon: "problems" },
        ...(admin ? [{ href: "/admin/activity", label: "Activity log", icon: "activity" } as const] : []),
        { href: "/admin/retention", label: "Deleting old data", icon: "retention" },
        { href: "/admin/legal/privacy", label: "Legal drafts", icon: "legal" },
        { href: "/app/account/security", label: "Security", icon: "security" },
      ],
    },
  ];
}
