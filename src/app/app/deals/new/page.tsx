import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import type { DealParty } from "@/lib/database.types";
import { requireMember } from "@/lib/session";
import { RECORD_ONLY_NOTE } from "@/components/deal-ui";
import { Card, Notice, PageHeader, PageSkeleton } from "@/components/ui";
import { NewDealForm } from "../forms";

export const metadata: Metadata = { title: "Record a loan" };

async function Content() {
  const { ctx } = await requireMember("/app/deals/new");
  const sides = (["operator", "investor"] as DealParty[]).filter((s) => ctx.roles.includes(s));
  if (!sides.length) {
    return (
      <Notice kind="warn">
        Loan records are for investors and operators. Add one of those roles from{" "}
        <Link className="underline" href="/app/onboarding">
          your roles
        </Link>
        .
      </Notice>
    );
  }
  return (
    <div className="grid gap-4">
      <Notice>{RECORD_ONLY_NOTE} Only record a loan you have already agreed with the other party. We recommend you each take independent legal advice.</Notice>
      <Card>
        <NewDealForm sides={sides} />
      </Card>
    </div>
  );
}

export default function NewDealPage() {
  return (
    <>
      <PageHeader title="Record a loan" sub="You record the terms as you understand them. You then get a one-time code to send to the other party, who records their own view." />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
