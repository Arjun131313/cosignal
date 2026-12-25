import type { Metadata } from "next";
import { Suspense } from "react";
import { requireMember } from "@/lib/session";
import { Card, Notice, PageHeader, PageSkeleton } from "@/components/ui";
import { AddPastLoansForm } from "../forms";

export const metadata: Metadata = { title: "Add past loans" };

async function Content() {
  const { ctx } = await requireMember("/app/past-loans/new");
  if (!ctx.roles.includes("operator")) return <Notice kind="warn">Only operators add past loans. If you were sent a code, enter it from the Past loans page.</Notice>;
  return (
    <div className="grid gap-4">
      <Notice>
        Include the ones that went badly. These loans show straight away, as self-reported, on any track record link you have shared, and on your profile to investors we have approved once listings are open. What happened to each loan is held back until your lender has answered. If one was late or not repaid, or once your lender answers any of them, this whole group stays on your record for good, so check it before you add it.
      </Notice>
      <Card>
        <AddPastLoansForm />
      </Card>
    </div>
  );
}

export default function NewPastLoansPage() {
  return (
    <>
      <PageHeader title="Add past loans" sub="Loans that have already ended, one lender at a time. A loan that is still running belongs in Loans." />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
