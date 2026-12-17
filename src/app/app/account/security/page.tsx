import type { Metadata } from "next";
import { Suspense } from "react";
import { safeNextPath } from "@/lib/access";
import { rolesRequireAal2 } from "@/lib/roles";
import { requireMember } from "@/lib/session";
import { Card, PageHeader, PageSkeleton } from "@/components/ui";
import { MfaPanel } from "./mfa";

export const metadata: Metadata = { title: "Security" };

async function Content({ searchParams }: { searchParams: PageProps<"/app/account/security">["searchParams"] }) {
  const { ctx } = await requireMember("/app/account/security");
  const sp = await searchParams;
  const next = safeNextPath(typeof sp.next === "string" ? sp.next : undefined, "/app");
  const required = rolesRequireAal2(ctx.roles) || ctx.staffRoles.length > 0;
  return (
    <Card>
      <MfaPanel required={required} next={next} />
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
