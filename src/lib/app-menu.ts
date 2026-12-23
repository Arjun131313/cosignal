import type { AppNavGroup, AppNavItem } from "@/components/app-frame";

/** Every page a member can open, in groups. An empty group is left out. */
export function memberMenu({ operator, investor, unread }: { operator: boolean; investor: boolean; unread: number }): AppNavGroup[] {
  const when = (show: boolean, ...items: AppNavItem[]) => (show ? items : []);
  const groups: AppNavGroup[] = [
    {
      items: [
        { href: "/app", label: "Dashboard", icon: "dashboard" },
        { href: "/app/start", label: "Getting started", icon: "start" },
        { href: "/app/notifications", label: "Notifications", icon: "notifications", badge: unread ? (unread > 99 ? "99+" : String(unread)) : undefined },
      ],
    },
    {
      title: "Lending",
      items: [
        ...when(operator || investor, { href: "/app/deals", label: "Loans", icon: "loans" }),
        ...when(investor, { href: "/app/lending", label: "My lending", icon: "lending" }),
        ...when(operator || investor, { href: "/app/repayments", label: "Repayments", icon: "repayments" }),
        ...when(operator, { href: "/app/monthly-updates", label: "Monthly updates", icon: "monthlyUpdates" }),
        ...when(operator || investor, { href: "/app/past-loans", label: "Past loans", icon: "pastLoans" }),
      ],
    },
    {
      title: "Finding each other",
      items: [
        ...when(investor, { href: "/app/discover", label: "Developments", icon: "developments" }),
        ...when(operator, { href: "/app/listings", label: "Listings", icon: "listings" }),
        ...when(operator || investor, { href: "/app/introductions", label: "Introductions", icon: "introductions" }),
        ...when(investor, { href: "/app/questions", label: "About me", icon: "questions" }, { href: "/app/preferences", label: "What I look for", icon: "preferences" }),
      ],
    },
    {
      title: "Your business",
      items: when(
        operator,
        { href: "/app/properties", label: "Properties", icon: "properties" },
        { href: "/app/projects", label: "Past projects", icon: "projects" },
        { href: "/app/track-record", label: "Track record", icon: "trackRecord" },
        { href: "/app/company", label: "Business", icon: "company" },
      ),
    },
    {
      title: "You",
      items: [
        { href: "/app/profile", label: "Profile", icon: "profile" },
        { href: "/app/account/security", label: "Security", icon: "security" },
        { href: "/app/account/data", label: "Your data", icon: "data" },
        { href: "/app/help", label: "Help and complaints", icon: "help" },
        { href: "/marketplace", label: "Marketplace demo", icon: "external" },
      ],
    },
  ];
  return groups.filter((g) => g.items.length > 0);
}

/** Every staff page. The activity log is for administrators only, as the page itself also checks. */
export function staffMenu(admin: boolean): AppNavGroup[] {
  return [
    { items: [{ href: "/admin", label: "Staff console", icon: "dashboard" }] },
    {
      title: "To answer",
      items: [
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
        { href: "/admin/invites", label: "Invitations", icon: "invites" },
      ],
    },
    {
      title: "Running the site",
      items: [
        { href: "/admin/problems", label: "Site problems", icon: "problems" },
        ...(admin ? [{ href: "/admin/activity", label: "Activity log", icon: "activity" } as const] : []),
        { href: "/admin/retention", label: "Deleting old data", icon: "retention" },
        { href: "/admin/legal/privacy", label: "Legal drafts", icon: "legal" },
        { href: "/app/account/security", label: "Security", icon: "security" },
      ],
    },
  ];
}
