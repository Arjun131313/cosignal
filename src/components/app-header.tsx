import { LogOut } from "lucide-react";
import { ROLE_LABELS } from "@/lib/roles";
import { getSession } from "@/lib/session";
import { setActiveRoleAction } from "@/app/app/actions";
import { AppSidebar, type AppNavGroup } from "./app-frame";
import { cx } from "./ui";

/** Side menu for signed-in pages: navigation, role switcher (when several roles) and sign out. */
export async function AppHeader() {
  const session = await getSession();
  if (!session) return <AppSidebar groups={[]} />;
  const { ctx, supabase } = session;
  const isStaff = ctx.staffRoles.length > 0;
  const { count: unread } = isStaff ? { count: 0 } : await supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null);
  const operator = ctx.roles.includes("operator");
  const investor = ctx.roles.includes("investor");

  const groups: AppNavGroup[] = isStaff
    ? [
        {
          items: [
            { href: "/admin", label: "Staff", icon: "dashboard" },
            { href: "/admin/members", label: "Members", icon: "profile" },
            { href: "/admin/companies", label: "Company letters", icon: "company" },
            { href: "/admin/loans", label: "Disputed loans", icon: "loans" },
            { href: "/admin/help", label: "Questions and complaints", icon: "help" },
            { href: "/admin/messages", label: "Contact form messages", icon: "messages" },
            { href: "/app/account/security", label: "Security", icon: "security" },
          ],
        },
      ]
    : [
        {
          items: [
            { href: "/app", label: "Dashboard", icon: "dashboard" },
            { href: "/app/start", label: "Getting started", icon: "start" },
            ...(operator || investor
              ? ([
                  { href: "/app/deals", label: "Loans", icon: "loans" },
                  ...(investor ? ([{ href: "/app/lending", label: "My lending", icon: "lending" }] as const) : []),
                  { href: "/app/past-loans", label: "Past loans", icon: "pastLoans" },
                  { href: "/app/repayments", label: "Repayments", icon: "repayments" },
                  { href: "/app/introductions", label: "Introductions", icon: "introductions" },
                ] as const)
              : []),
            { href: "/app/notifications", label: "Notifications", icon: "notifications", badge: unread ? (unread > 99 ? "99+" : String(unread)) : undefined },
          ],
        },
        ...(operator || investor
          ? [
              {
                title: "Property",
                items: [
                  ...(investor ? ([
                        { href: "/app/discover", label: "Developments", icon: "developments" },
                        { href: "/app/questions", label: "About me", icon: "questions" },
                        { href: "/app/preferences", label: "What I look for", icon: "preferences" },
                      ] as const) : []),
                  ...(operator
                    ? ([
                        { href: "/app/listings", label: "Listings", icon: "listings" },
                        { href: "/app/properties", label: "Properties", icon: "properties" },
                        { href: "/app/monthly-updates", label: "Monthly updates", icon: "monthlyUpdates" },
                        { href: "/app/track-record", label: "Track record", icon: "trackRecord" },
                        { href: "/app/projects", label: "Past projects", icon: "projects" },
                        { href: "/app/company", label: "Business", icon: "company" },
                      ] as const)
                    : []),
                ],
              },
            ]
          : []),
        {
          title: "You",
          items: [
            { href: "/app/profile", label: "Profile", icon: "profile" },
            { href: "/app/account/security", label: "Security", icon: "security" },
            { href: "/app/account/data", label: "Your data", icon: "data" },
            { href: "/app/help", label: "Help and complaints", icon: "help" },
            { href: "/marketplace", label: "Marketplace demonstration", icon: "external" },
          ],
        },
      ];

  return (
    <AppSidebar
      groups={groups}
      footer={
        <div className="space-y-3">
          {ctx.roles.length > 1 && (
            <form action={setActiveRoleAction} aria-label="Switch role">
              <p className="mb-1.5 text-xs text-ink-600">Viewing as</p>
              <div className="flex flex-wrap gap-1 rounded-lg bg-ink-100 p-1 text-xs">
                {ctx.roles.map((r) => (
                  <button
                    key={r}
                    type="submit"
                    name="role"
                    value={r}
                    aria-pressed={ctx.activeRole === r}
                    className={cx("flex-1 rounded-md px-2 py-1.5 font-medium", ctx.activeRole === r ? "bg-white text-ink-900 shadow-[var(--shadow-card)]" : "text-ink-700 hover:text-ink-900")}
                  >
                    {ROLE_LABELS[r].label}
                  </button>
                ))}
              </div>
            </form>
          )}
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 text-sm">
              {ctx.fullName && <p className="truncate font-medium text-ink-900">{ctx.fullName}</p>}
              {(isStaff || ctx.roles.length === 1) && <p className="text-xs text-ink-600">{isStaff ? "Staff" : ROLE_LABELS[ctx.roles[0]].label}</p>}
            </div>
            <form action="/auth/sign-out" method="post">
              <button type="submit" className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-sm font-medium text-ink-700 transition-colors hover:bg-ink-100 hover:text-ink-900">
                <LogOut size={15} aria-hidden="true" /> Sign out
              </button>
            </form>
          </div>
        </div>
      }
    />
  );
}
