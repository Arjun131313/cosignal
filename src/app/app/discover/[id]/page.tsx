import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireMember } from "@/lib/session";
import { ActionForm } from "@/components/action-form";
import { ListingFacts } from "@/components/listing-facts";
import { MembersOnly, isApproved } from "@/components/members-only";
import { ReportForm } from "@/components/report-form";
import { Button, Card, Field, PageHeader, PageSkeleton, SectionTitle, buttonClass } from "@/components/ui";
import { requestIntroductionAction } from "../../introductions/actions";
import { reportListingAction } from "../actions";

export const metadata: Metadata = { title: "Development" };

async function Content({ params, searchParams }: PageProps<"/app/discover/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase } = await requireMember(`/app/discover/${encodeURIComponent(id)}`);
  // live_listings() returns only what this member may see, so an unknown, hidden or unpublished id is simply absent.
  const [{ data }, { data: access }, { data: intros }] = await Promise.all([supabase.rpc("live_listings"), supabase.rpc("my_feature_access"), supabase.rpc("my_introductions")]);
  const l = data?.find((x) => x.id === id);
  if (!l) {
    if (await isApproved(supabase, "investor")) notFound();
    return (
      <>
        <PageHeader title="Development" />
        <MembersOnly supabase={supabase} />
      </>
    );
  }
  const open = intros?.find((i) => i.listing_id === l.id && (i.status === "requested" || i.status === "accepted"));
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
      {access?.[0]?.introductions && (
        <Card className="mt-5">
          <SectionTitle>Introduction</SectionTitle>
          {open ? (
            <Link href={`/app/introductions/${open.id}`} className={buttonClass("secondary")}>
              Open your introduction
            </Link>
          ) : (
            <ActionForm action={requestIntroductionAction} label="Ask for an introduction">
              <input type="hidden" name="listingId" value={l.id} />
              <Field label="Your note to the operator" name="note" as="textarea" rows={3} hint="They see this and your reference, not your name. If they accept, they see your name and you can message each other." />
              <p className="text-sm text-ink-500">Asking is not a commitment to lend. Your capital is at risk with any loan; take independent advice first.</p>
              <div>
                <Button type="submit">Ask for an introduction</Button>
              </div>
            </ActionForm>
          )}
        </Card>
      )}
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
