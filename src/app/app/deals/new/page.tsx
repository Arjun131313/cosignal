import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import type { DealParty } from "@/lib/database.types";
import { isUuid } from "@/lib/ids";
import { requireMember } from "@/lib/session";
import { RECORD_ONLY_NOTE } from "@/components/deal-ui";
import { Card, Notice, PageHeader, PageSkeleton } from "@/components/ui";
import { NewDealForm } from "../forms";

export const metadata: Metadata = { title: "Record a loan" };

async function Content({ searchParams }: Pick<PageProps<"/app/deals/new">, "searchParams">) {
  const { introduction } = await searchParams;
  const { supabase, ctx } = await requireMember("/app/deals/new");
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
  // Only the member's own introductions come back, so another id is simply not found.
  const { data: intros } = isUuid(introduction) ? await supabase.rpc("my_introductions") : { data: [] };
  const from = intros?.find((i) => i.id === introduction && i.status === "accepted" && sides.includes(i.side));
  return (
    <div className="grid gap-4">
      <Notice>{RECORD_ONLY_NOTE} Only record a loan you have already agreed with the other party. We recommend you each take independent legal advice.</Notice>
      <Card>
        <NewDealForm sides={sides} about={from && { title: from.listing_title, side: from.side, introduction: from.id }} />
      </Card>
    </div>
  );
}

export default function NewDealPage({ searchParams }: PageProps<"/app/deals/new">) {
  return (
    <>
      <PageHeader title="Record a loan" sub="Fill in what you agreed. We then give you a code to send to the other person, so they can confirm it." />
      <Suspense fallback={<PageSkeleton />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}
