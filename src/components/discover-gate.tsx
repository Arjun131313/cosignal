import Link from "next/link";
import type { ReactNode } from "react";
import type { SessionContext } from "@/lib/session";
import type { ServerSupabase } from "@/lib/supabase/server";
import { MembersOnly, isApproved } from "./members-only";
import { Notice, buttonClass } from "./ui";

/** What stands between this member and real projects, or null when nothing does. The database asks all of it again. */
export async function discoverGate(supabase: ServerSupabase, ctx: Pick<SessionContext, "roles">): Promise<{ blocked: ReactNode; sandbox: boolean }> {
  if (!ctx.roles.includes("investor"))
    return {
      sandbox: false,
      blocked: (
        <Notice kind="warn">
          This page is for investors. Add that role from{" "}
          <Link className="underline" href="/app/onboarding">
            your roles
          </Link>
          .
        </Notice>
      ),
    };
  const { data: access } = await supabase.rpc("my_feature_access");
  const sandbox = Boolean(access?.[0]?.sandbox);
  if (!access?.[0]?.listings)
    return {
      sandbox,
      blocked: (
        <Notice kind="gated" title="Real developments are not shown yet">
          <p>We will not show real developments to investors until we have written regulatory advice. You can explore the marketplace now with fictional operators and developments.</p>
          <Link href="/marketplace" className={buttonClass("secondary", "sm", "mt-3")}>
            Explore the demonstration
          </Link>
        </Notice>
      ),
    };
  return { sandbox, blocked: (await isApproved(supabase, "investor")) ? null : <MembersOnly supabase={supabase} /> };
}

export function DiscoverNotices({ sandbox }: { sandbox: boolean }) {
  return (
    <>
      {sandbox && <Notice title="Test login">You are seeing listings made by other test logins. Every person and project here is made up.</Notice>}
      <Notice>Every figure is the operator&apos;s own and has not been checked by us. A match compares facts with what you asked for. It is not a recommendation. Your capital is at risk: get independent legal and financial advice. We never hold or move money, set terms or give advice.</Notice>
    </>
  );
}
