import type { Metadata } from "next";
import Link from "next/link";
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
        <Notice>Every staff action is written to the audit log. Your view of private messages is blocked by the database.</Notice>
        <Link href="/admin/invites" className="mt-3 block text-sm text-ink-700 underline">
          Invitations to the private beta
        </Link>
        <Link href="/admin/listings" className="mt-3 block text-sm text-ink-700 underline">
          Listings waiting for checks before publishing
        </Link>
        <Link href="/admin/reports" className="mt-3 block text-sm text-ink-700 underline">
          Reports from members
        </Link>
        <Link href="/admin/retention" className="mt-3 block text-sm text-ink-700 underline">
          Deleting old data: how long each kind is kept
        </Link>
        <Link href="/admin/integrity" className="mt-3 inline-block text-sm text-ink-700 underline">
          Track record reviews: possible connections between the two sides, or unusually fast repayments
        </Link>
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
