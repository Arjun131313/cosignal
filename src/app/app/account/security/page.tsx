import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { UPDATE_PASSWORD_PATH, aalRedirect, safeNextPath } from "@/lib/access";
import { rolesRequireAal2 } from "@/lib/roles";
import { requireMember } from "@/lib/session";
import { Card, Notice, PageHeader, PageSkeleton, SectionTitle, buttonClass } from "@/components/ui";
import { Devices } from "./devices";
import { MfaPanel } from "./mfa";

export const metadata: Metadata = { title: "Security" };

async function Content({ searchParams }: { searchParams: PageProps<"/app/account/security">["searchParams"] }) {
  const { ctx, supabase } = await requireMember("/app/account/security");
  const sp = await searchParams;
  const next = safeNextPath(typeof sp.next === "string" ? sp.next : undefined, "/app");
  const { data: codesLeft } = ctx.currentLevel === "aal2" ? await supabase.rpc("two_step_backup_codes_left") : { data: null };
  // Not while a code is still needed: that comes first.
  const signedInFully = aalRedirect({ ...ctx, path: UPDATE_PASSWORD_PATH, staff: ctx.staffRoles.length > 0 }) === null;
  const required = rolesRequireAal2(ctx.roles) || ctx.staffRoles.length > 0;
  return (
    <div className="grid gap-5">
      <Card>
        {sp.reset === "1" && ctx.nextLevel !== "aal2" && (
          <div className="mb-4">
            <Notice title="Your old authenticator app has been removed">Set up two-step sign-in on your new phone now. If you think someone else has your password, change it as well.</Notice>
          </div>
        )}
        <MfaPanel required={required} next={next} codesLeft={codesLeft} />
      </Card>
      {signedInFully && <Card>
        <SectionTitle>Password</SectionTitle>
        <p className="mb-4 text-sm text-ink-700">Changing it signs you out everywhere else.</p>
        <Link href={UPDATE_PASSWORD_PATH} className={buttonClass("secondary")}>
          Change your password
        </Link>
      </Card>}
      {signedInFully && <Devices supabase={supabase} staff={ctx.staffRoles.length > 0} />}
    </div>
  );
}

export default function SecurityPage(props: PageProps<"/app/account/security">) {
  return (
    <>
      <PageHeader title="Security" sub="Two-step sign-in is required for operators and staff, and recommended for everyone." />
      <Suspense fallback={<PageSkeleton />}>
        <Content searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}
