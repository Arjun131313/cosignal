import Link from "next/link";
import { BRAND } from "@/lib/brand";
import { ROLE_LABELS } from "@/lib/roles";
import { getSession } from "@/lib/session";
import { setActiveRoleAction } from "@/app/app/actions";
import { NavLinks } from "./nav-links";
import { Logo, buttonClass, cx } from "./ui";

export function AppHeaderShell({ children }: { children?: React.ReactNode }) {
  return (
    <header className="border-b border-line/70 bg-paper/90 backdrop-blur">
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-3 sm:px-6">
        <Link href="/app" className="flex items-center gap-2 text-ink-900">
          <Logo />
          <span className="font-display text-[1.35rem]">{BRAND}</span>
        </Link>
        {children}
      </div>
    </header>
  );
}

/** Header for signed-in pages: navigation, role switcher (when several roles) and sign out. */
export async function AppHeader() {
  const session = await getSession();
  if (!session) return <AppHeaderShell />;
  const { ctx, supabase } = session;
  const isStaff = ctx.staffRoles.length > 0;
  const { count: unread } = isStaff ? { count: 0 } : await supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null);
  const nav = isStaff
    ? [
        { href: "/admin", label: "Staff" },
        { href: "/app/account/security", label: "Security" },
      ]
    : [
        { href: "/app", label: "Dashboard" },
        ...(ctx.roles.includes("operator") || ctx.roles.includes("investor") ? [{ href: "/app/deals", label: "Loans" }, { href: "/app/repayments", label: "Repayments" }] : []),
        { href: "/app/profile", label: "Profile" },
        ...(ctx.roles.includes("operator") ? [{ href: "/app/listings", label: "Listings" }] : []),
        ...(ctx.roles.includes("investor") ? [{ href: "/app/discover", label: "Developments" }] : []),
        ...(ctx.roles.includes("operator") || ctx.roles.includes("investor") ? [{ href: "/app/introductions", label: "Introductions" }] : []),
        ...(ctx.roles.includes("operator") ? [{ href: "/app/track-record", label: "Track record" }, { href: "/app/company", label: "Company" }] : []),
        { href: "/app/account/security", label: "Security" },
        { href: "/app/account/data", label: "Your data" },
        { href: "/app/notifications", label: unread ? `Notifications (${unread > 99 ? "99+" : unread})` : "Notifications" },
        { href: "/marketplace", label: "Marketplace demonstration" },
      ];
  return (
    <AppHeaderShell>
      <nav aria-label="Account" className="no-scrollbar -mx-1 flex max-w-full items-center gap-0.5 overflow-x-auto px-1 text-sm">
        <NavLinks items={nav} />
      </nav>
      <div className="flex flex-wrap items-center gap-2">
        {ctx.roles.length > 1 && (
          <form action={setActiveRoleAction} aria-label="Switch role" className="flex items-center gap-1 rounded-lg bg-paper p-1 text-xs">
            <span className="px-1 text-ink-500">Viewing as</span>
            {ctx.roles.map((r) => (
              <button
                key={r}
                type="submit"
                name="role"
                value={r}
                aria-pressed={ctx.activeRole === r}
                className={cx("rounded-md px-2 py-1 font-medium", ctx.activeRole === r ? "bg-ink-900 text-white" : "text-ink-700 hover:bg-white")}
              >
                {ROLE_LABELS[r].label}
              </button>
            ))}
          </form>
        )}
        {ctx.roles.length === 1 && <span className="rounded-md bg-paper px-2.5 py-1 text-xs font-semibold text-ink-700 ring-1 ring-inset ring-line">{ROLE_LABELS[ctx.roles[0]].label}</span>}
        <form action="/auth/sign-out" method="post">
          <button type="submit" className={buttonClass("ghost", "sm")}>
            Sign out
          </button>
        </form>
      </div>
    </AppHeaderShell>
  );
}
