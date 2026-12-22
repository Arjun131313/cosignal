import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { UPDATE_PASSWORD_PATH, aalRedirect, safeNextPath } from "@/lib/access";
import { rolesRequireAal2 } from "@/lib/roles";
import { requireMember } from "@/lib/session";
import { Card, PageHeader, PageSkeleton, SectionTitle, buttonClass } from "@/components/ui";
import { MfaPanel } from "./mfa";

export const metadata: Metadata = { title: "Security" };

async function Content({ searchParams }: { searchParams: PageProps<"/app/account/security">["searchParams"] }) {
  const { ctx } = await requireMember("/app/account/security");
  const sp = await searchParams;
  const next = safeNextPath(typeof sp.next === "string" ? sp.next : undefined, "/app");
  // Not while a code is still needed: that comes first.
  const signedInFully = aalRedirect({ ...ctx, path: UPDATE_PASSWORD_PATH, staff: ctx.staffRoles.length > 0 }) === null;
  const required = rolesRequireAal2(ctx.roles) || ctx.staffRoles.length > 0;
  return (
    <div className="grid gap-5">
      <Card>
        <MfaPanel required={required} next={next} />
      </Card>
      {signedInFully && <Card>
        <SectionTitle>Password</SectionTitle>
        <p className="mb-4 text-sm text-ink-700">Changing it signs you out everywhere else.</p>
        <Link href={UPDATE_PASSWORD_PATH} className={buttonClass("secondary")}>
          Change your password
        </Link>
      </Card>}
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
