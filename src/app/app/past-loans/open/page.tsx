import type { Metadata } from "next";
import { Suspense } from "react";
import { requireMember } from "@/lib/session";
import { Card, PageHeader, PageSkeleton } from "@/components/ui";
import { OpenPastLoansForm } from "../forms";

export const metadata: Metadata = { title: "Open past loans" };

async function Content() {
  await requireMember("/app/past-loans/open");
  return (
    <Card>
      <OpenPastLoansForm />
    </Card>
  );
}

export default function OpenPastLoansPage() {
  return (
    <>
      <PageHeader title="Say what happened to past loans" sub="An operator you lent to sent you a code. Enter it to see the loans they listed. Your name is shown to that operator once you do." />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
