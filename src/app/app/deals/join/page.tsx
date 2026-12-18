import type { Metadata } from "next";
import { Suspense } from "react";
import { requireMember } from "@/lib/session";
import { RECORD_ONLY_NOTE } from "@/components/deal-ui";
import { Card, Notice, PageHeader, PageSkeleton } from "@/components/ui";
import { JoinDealForm } from "../forms";

export const metadata: Metadata = { title: "Join a loan record" };

async function Content() {
  await requireMember("/app/deals/join");
  return (
    <div className="grid gap-4">
      <Notice>{RECORD_ONLY_NOTE}</Notice>
      <Card>
        <JoinDealForm />
      </Card>
    </div>
  );
}

export default function JoinDealPage() {
  return (
    <>
      <PageHeader title="Join a loan record" sub="The other party started a record of your loan and sent you a code. Enter it here." />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
