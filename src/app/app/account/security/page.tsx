import type { Metadata } from "next";
import { Suspense } from "react";
import { safeNextPath } from "@/lib/access";
import { rolesRequireAal2 } from "@/lib/roles";
import { requireMember } from "@/lib/session";
import { Card, Notice, PageHeader, PageSkeleton } from "@/components/ui";
import { MfaPanel } from "./mfa";

export const metadata: Metadata = { title: "Security" };

async function Content({ searchParams }: { searchParams: PageProps<"/app/account/security">["searchParams"] }) {
  const { ctx, supabase } = await requireMember("/app/account/security");
  const sp = await searchParams;
  const next = safeNextPath(typeof sp.next === "string" ? sp.next : undefined, "/app");
  const { data: codesLeft } = ctx.currentLevel === "aal2" ? await supabase.rpc("two_step_backup_codes_left") : { data: null };
  const required = rolesRequireAal2(ctx.roles) || ctx.staffRoles.length > 0;
  return (
    <Card>
      {sp.reset === "1" && ctx.nextLevel !== "aal2" && (
        <div className="mb-4">
          <Notice title="Your old authenticator app has been removed">Set up two-step sign-in on your new phone now. If you think someone else has your password, change it as well.</Notice>
        </div>
      )}
      <MfaPanel required={required} next={next} codesLeft={codesLeft} />
    </Card>
  );
}

export default function SecurityPage(props: PageProps<"/app/account/security">) {
  return (
    <>
      <PageHeader title="Two-step sign-in" sub="Required for operators and staff. Recommended for everyone." />
      <Suspense fallback={<PageSkeleton />}>
        <Content searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}
