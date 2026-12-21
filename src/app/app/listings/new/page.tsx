import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { EMPTY_DRAFT } from "@/lib/marketplace/listing-draft";
import { requireMember } from "@/lib/session";
import { Card, PageHeader, PageSkeleton } from "@/components/ui";
import { ListingForm } from "../forms";

export const metadata: Metadata = { title: "List a development" };

async function Content() {
  const { ctx } = await requireMember("/app/listings/new");
  if (!ctx.roles.includes("operator")) redirect("/app/listings");
  return (
    <Card>
      <ListingForm draft={EMPTY_DRAFT} />
    </Card>
  );
}

export default function NewListingPage() {
  return (
    <>
      <PageHeader title="List a development" sub="Every figure you enter is shown as self-reported. You can save a draft at any point." />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
