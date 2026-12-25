import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { formatDate } from "@/lib/format";
import { isUuid } from "@/lib/ids";
import { SHARE, shareValue } from "@/lib/member-introductions";
import { requireMember } from "@/lib/session";
import { ActionForm } from "@/components/action-form";
import { FitNote, SaveButton } from "@/components/found-projects";
import { ListingFacts } from "@/components/listing-facts";
import { MembersOnly, isApproved } from "@/components/members-only";
import { PhotoStrip } from "@/components/picture";
import { ReportForm } from "@/components/report-form";
import { Button, Card, PageHeader, PageSkeleton, SectionTitle, buttonClass } from "@/components/ui";
import { AskForm } from "../../introductions/ask-form";
import { reportListingAction, saveAction } from "../actions";

export const metadata: Metadata = { title: "Development" };

async function Content({ params, searchParams }: PageProps<"/app/discover/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase } = await requireMember(`/app/discover/${encodeURIComponent(id)}`);
  // search_listings() returns only what this member may see, so an unknown, hidden or unpublished id is simply absent.
  const [{ data }, { data: access }, { data: intros }, { data: kept }, { data: prefs }] = await Promise.all([
    isUuid(id) ? supabase.rpc("search_listings", { p_ids: [id] }) : { data: [] },
    supabase.rpc("my_feature_access"),
    supabase.rpc("my_introductions"),
    isUuid(id) ? supabase.from("saved_items").select("note").eq("listing_id", id).maybeSingle() : { data: null },
    supabase.from("investor_preferences").select("ref, strategies, property_types, regions, security, months_min, months_max, funds_from").maybeSingle(),
    isUuid(id) ? supabase.rpc("note_view", { p_listing_id: id }) : null,
    supabase.rpc("count_use", { p_name: "project_opened" }),
  ]);
  const l = data?.[0];
  if (!l) {
    if (await isApproved(supabase, "investor")) notFound();
    return (
      <>
        <PageHeader title="Development" />
        <MembersOnly supabase={supabase} />
      </>
    );
  }
  const { data: pictures } = await supabase.rpc("operator_pictures_for", { p_operator_ids: [], p_listing_ids: [l.id] });
  const open = intros?.find((i) => i.listing_id === l.id && (i.status === "requested" || i.status === "accepted"));
  const shareable = SHARE.flatMap((x) => {
    const value = shareValue(x.key, prefs ?? null);
    return value ? [{ key: x.key, label: x.label, value }] : [];
  });
  return (
    <>
      <PageHeader
        title={l.title}
        trail={[{ href: "/app/discover", label: "Projects" }]}
        sub={`Listed by ${l.operator_name}${l.company_name ? `, ${l.company_name}` : ""}`}
        actions={
          <>
            <SaveButton kind="project" id={l.id} savedId={l.saved_id} name={l.title} />
            <Link href={`/operators/${l.operator_id}`} className={buttonClass("secondary")}>
              About the operator
            </Link>
          </>
        }
      />
      <PhotoStrip pictures={pictures ?? []} />
      {l.fit !== "none" && (
        <div className="mb-5 grid gap-2">
          <FitNote project={l} />
          <p className="text-xs text-ink-500">This compares the operator&apos;s own figures with what you asked for. It is not a recommendation. Your capital is at risk.</p>
        </div>
      )}
      {prefs?.funds_from && new Date(prefs.funds_from) > new Date() && (
        <p className="mb-5 text-sm text-ink-700">
          You said your money is free from {formatDate(prefs.funds_from)}. Only you can see this. <Link href="/app/preferences" className="font-semibold underline underline-offset-2">Change it</Link>
        </p>
      )}
      <ListingFacts listing={l} />
      {access?.[0]?.introductions && (
        <Card className="mt-5">
          <SectionTitle>Introduction</SectionTitle>
          {open ? (
            <Link href={`/app/introductions/${open.id}`} className={buttonClass("secondary")}>
              Open your introduction
            </Link>
          ) : (
            <AskForm listingId={l.id} reference={prefs?.ref ?? null} options={shareable} />
          )}
        </Card>
      )}
      <Card className="mt-5">
        <details className="fold" open={Boolean(kept?.note)}>
          <summary>Your private note</summary>
          <ActionForm action={saveAction} label="Your private note" className="mt-3" keepValues>
            <input type="hidden" name="kind" value="project" />
            <input type="hidden" name="target" value={l.id} />
            {/* Its own id: the introduction form above also has a box called "note". */}
            <div className="grid gap-1.5 text-sm font-semibold">
              <label htmlFor="private-note">Note</label>
              <textarea id="private-note" name="note" rows={3} maxLength={2000} defaultValue={kept?.note} className="control" aria-describedby="private-note-hint" />
              <p id="private-note-hint" className="text-xs font-normal text-ink-500">
                Only you can read this. Saving a note also saves the project.
              </p>
            </div>
            <div>
              <Button type="submit" variant="secondary">
                Save note
              </Button>
            </div>
          </ActionForm>
        </details>
      </Card>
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
