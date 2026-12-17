import type { Metadata } from "next";
import { Suspense } from "react";
import { requireMember } from "@/lib/session";
import { Card, Notice, PageHeader, PageSkeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Staff" };

async function Content() {
  // Staff only, and only after two-step sign-in (see memberRedirect).
  const { ctx } = await requireMember("/admin");
  return (
    <Card>
      <p className="text-ink-700">Signed in as staff ({ctx.staffRoles.join(", ")}) with two-step sign-in.</p>
      <div className="mt-4">
        <Notice>Review queues for company checks and director matches arrive in the next stage. Every staff action will be written to the audit log.</Notice>
      </div>
    </Card>
  );
}

export default function AdminPage() {
  return (
    <>
      <PageHeader title="Staff console" />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
