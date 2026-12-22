import type { Metadata } from "next";
import { Suspense } from "react";
import { requireMember } from "@/lib/session";
import { PageHeader, PageSkeleton } from "@/components/ui";
import { MemberSearch } from "./search";

export const metadata: Metadata = { title: "Members" };

async function Content() {
  await requireMember("/admin/members");
  return <MemberSearch />;
}

export default function MembersPage() {
  return (
    <>
      <PageHeader title="Members" sub="Find a member to help them, or to look into a report." />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
