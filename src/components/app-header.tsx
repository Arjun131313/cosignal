import { headers } from "next/headers";
import { LogOut } from "lucide-react";
import { deviceLabel } from "@/lib/device";
import { ROLE_LABELS } from "@/lib/roles";
import { getSession } from "@/lib/session";
import { setActiveRoleAction } from "@/app/app/actions";
import { memberMenu, memberSections, staffMenu } from "@/lib/app-menu";
import { AppSidebar, SectionTabs } from "./app-frame";
import { cx } from "./ui";

/** Side menu for signed-in pages: navigation, role switcher (when several roles) and sign out. */
export async function AppHeader() {
  const session = await getSession();
  if (!session) return <AppSidebar groups={[]} />;
  const { ctx, supabase } = session;
  const isStaff = ctx.staffRoles.length > 0;
  // For the member's own list of devices. Only the first page of each session is written down.
  const noted = supabase.rpc("note_sign_in", { p_device: deviceLabel((await headers()).get("user-agent")) });
  const [{ count: unread }, { data: access }] = isStaff
    ? [{ count: 0 }, { data: null }]
    : await Promise.all([supabase.from("notifications").select("kind", { count: "exact", head: true }).is("read_at", null), supabase.rpc("my_feature_access")]);
  await noted;
  const operator = ctx.roles.includes("operator");
  const investor = ctx.roles.includes("investor");

  const groups = isStaff ? staffMenu(ctx.staffRoles.includes("admin"), ctx.staffRoles.every((r) => r === "support")) : memberMenu({ operator, investor, finding: Boolean(access?.[0]?.listings || access?.[0]?.introductions), unread: unread ?? 0 });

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

/** Tabs for the section a member is in. Staff pages have none. */
export async function MemberTabs() {
  const session = await getSession();
  if (!session || session.ctx.staffRoles.length > 0) return null;
  const { roles } = session.ctx;
  return <SectionTabs sections={memberSections({ operator: roles.includes("operator"), investor: roles.includes("investor") }).map(({ pages }) => ({ pages }))} />;
}
