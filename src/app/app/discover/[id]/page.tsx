import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireMember } from "@/lib/session";
import { ListingFacts } from "@/components/listing-facts";
import { ReportForm } from "@/components/report-form";
import { PageHeader, PageSkeleton, buttonClass } from "@/components/ui";
import { reportListingAction } from "../actions";

export const metadata: Metadata = { title: "Development" };

async function Content({ params, searchParams }: PageProps<"/app/discover/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase } = await requireMember(`/app/discover/${encodeURIComponent(id)}`);
  // live_listings() returns only what this member may see, so an unknown, hidden or unpublished id is simply absent.
  const { data } = await supabase.rpc("live_listings");
  const l = data?.find((x) => x.id === id);
  if (!l) notFound();
  return (
    <>
      <PageHeader
        title={l.title}
        sub={`Listed by ${l.operator_name}${l.company_name ? `, ${l.company_name}` : ""}`}
        actions={
          <Link href={`/operators/${l.operator_id}`} className={buttonClass("secondary")}>
            About the operator
          </Link>
        }
      />
      <ListingFacts listing={l} />
      <ReportForm action={reportListingAction} hidden={{ listingId: l.id }} what="this listing" done={sp.reported === "1"} failed={sp.reported === "0"} />
    </>
  );
}

export default function DiscoverListingPage(props: PageProps<"/app/discover/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content {...props} />
    </Suspense>
  );
}
