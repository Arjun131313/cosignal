import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { ListingEventKind } from "@/lib/database.types";
import { formatDateTime } from "@/lib/format";
import { LISTING_STATUS, canEdit, listingActions, rowToDraft } from "@/lib/listings";
import { requireMember } from "@/lib/session";
import { TonePill } from "@/components/deal-ui";
import { ListingFacts } from "@/components/listing-facts";
import { Button, Card, Notice, PageHeader, PageSkeleton, SectionTitle } from "@/components/ui";
import { changeListingAction, deleteDraftAction } from "../actions";
import { ListingPhotos } from "../../pictures/pictures";
import { ListingFiles } from "../files";
import { ListingForm } from "../forms";

export const metadata: Metadata = { title: "Your listing" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EVENT: Record<ListingEventKind, string> = {
  submitted: "You sent it for checks",
  recalled: "You called it back",
  published: "Staff published it",
  changes_requested: "Staff sent it back",
  taken_down: "You took it down to edit",
  closed: "You closed it",
  removed_by_staff: "Staff took it down after a report",
};

async function Content({ params, searchParams }: PageProps<"/app/listings/[id]">) {
  const { id } = await params;
  const { supabase, ctx } = await requireMember(`/app/listings/${encodeURIComponent(id)}`);
  if (!UUID.test(id)) notFound();
  const [{ data: l }, { data: events }, { data: files }, { data: pictures }, sp] = await Promise.all([
    supabase.from("listings").select("*").eq("id", id).eq("operator_id", ctx.userId).maybeSingle(),
    supabase.from("listing_events").select("*").eq("listing_id", id).order("id", { ascending: false }),
    supabase.from("listing_files").select("*").eq("listing_id", id).is("purged_at", null).order("created_at"),
    supabase.from("operator_pictures").select("id, kind, caption, ready_at").eq("listing_id", id).order("created_at"),
    searchParams,
  ]);
  if (!l) notFound();
  const status = LISTING_STATUS[l.status];
  const editing = canEdit(l.status);
  return (
    <>
      <PageHeader title={l.title || "Untitled draft"} trail={[{ href: "/app/listings", label: "Your listings" }]} sub={status.note} actions={<TonePill tone={status.tone}>{status.label}</TonePill>} />
      <div className="grid gap-5">
        {sp.error && <Notice kind="warn">That change was not saved. The listing may have moved on; check its status and try again.</Notice>}
        {l.status === "changes_requested" && events?.[0]?.reason && <Notice kind="gated" title="What staff asked for">{events[0].reason}</Notice>}
        {editing ? (
          <Card>
            <ListingForm listingId={l.id} draft={rowToDraft(l)} />
          </Card>
        ) : (
          <>
            <ListingFacts listing={l} />
            <form action={changeListingAction} className="flex flex-wrap gap-2">
              <input type="hidden" name="listingId" value={l.id} />
              {listingActions(l.status).map((a) => (
                <Button key={a.action} type="submit" name="action" value={a.action} variant={a.action === "close" ? "danger" : "secondary"}>
                  {a.label}
                </Button>
              ))}
            </form>
            {l.status === "published" && <p className="text-sm text-ink-500">If you take it down to edit, staff check it again before it goes back up. Closing cannot be undone.</p>}
          </>
        )}
        <Card>
          <SectionTitle>Photos</SectionTitle>
          <p className="mb-4 text-sm text-ink-700">
            Once listings are open to investors, approved investors see these when yours is published. Our staff look at them first.
            {editing ? "" : " Photos can be changed only while you are editing the listing."}
          </p>
          <ListingPhotos listingId={l.id} pictures={(editing ? pictures : pictures?.filter((p) => p.ready_at)) ?? []} closed={!editing} />
        </Card>
        <Card>
          <SectionTitle>Document room</SectionTitle>
          <p className="mb-4 text-sm text-ink-700">
            Only an investor whose introduction you have both accepted can open these, and you can see when they do. Our staff can open them once you send the listing, to check it.
            {editing ? "" : " Files can be changed only while you are editing the listing."}
          </p>
          <ListingFiles listingId={l.id} files={files ?? []} editing={editing} />
        </Card>
        {events?.length ? (
          <Card>
            <SectionTitle>History</SectionTitle>
            <ol className="grid gap-2 text-sm">
              {events.map((e) => (
                <li key={e.id}>
                  <span className="font-semibold">{EVENT[e.kind]}</span> <span className="text-ink-500">{formatDateTime(e.created_at)}</span>
                  {e.reason && <span className="block break-words text-ink-700">{e.reason}</span>}
                </li>
              ))}
            </ol>
          </Card>
        ) : (
          l.status === "draft" &&
          !files?.length && (
            <form action={deleteDraftAction}>
              <input type="hidden" name="listingId" value={l.id} />
              <Button type="submit" variant="danger" size="sm">
                Delete this draft
              </Button>
            </form>
          )
        )}
      </div>
    </>
  );
}

export default function ListingPage(props: PageProps<"/app/listings/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content {...props} />
    </Suspense>
  );
}
