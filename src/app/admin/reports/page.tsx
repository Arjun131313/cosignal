import type { Metadata } from "next";
import { Suspense } from "react";
import type { ReportTarget } from "@/lib/database.types";
import { formatDateTime } from "@/lib/format";
import { requireMember } from "@/lib/session";
import { Button, Card, Notice, PageHeader, PageSkeleton } from "@/components/ui";
import { StaffPictures } from "@/components/staff-pictures";
import { decideReportAction } from "./actions";

export const metadata: Metadata = { title: "Reports from members" };

const WHAT: Record<ReportTarget, string> = { operator: "Operator profile", listing: "Listing", introduction: "Introduction", message: "Private message", loan_message: "Message about a loan", review: "Review", update: "Project update", extension: "Request for more time on a loan", past_project: "Past project" };

async function Content({ searchParams }: { searchParams: PageProps<"/admin/reports">["searchParams"] }) {
  const { supabase } = await requireMember("/admin/reports");
  const sp = await searchParams;
  const { data, error } = await supabase.from("content_reports").select("*").order("created_at", { ascending: false }).limit(200);
  const open = data?.filter((r) => r.status === "open") ?? [];
  const done = data?.filter((r) => r.status !== "open") ?? [];
  const listingIds = open.filter((r) => r.target_type === "listing").map((r) => r.target_id);
  const { data: listings } = listingIds.length ? await supabase.from("listings").select("id, title, summary").in("id", listingIds) : { data: [] };
  const projectIds = open.filter((r) => r.target_type === "past_project").map((r) => r.target_id);
  const { data: photos } = projectIds.length ? await supabase.from("past_project_pictures").select("id, project_id, caption").in("project_id", projectIds).not("ready_at", "is", null) : { data: [] };
  const reportedIds = (type: ReportTarget) => open.filter((r) => r.target_type === type).map((r) => r.target_id);
  const { data: showcase } = await supabase.rpc("operator_pictures_for", { p_operator_ids: reportedIds("operator"), p_listing_ids: reportedIds("listing") });
  const { data: updatePhotos } = await supabase.rpc("reported_update_photos");
  const listingById = new Map((listings ?? []).map((l) => [l.id, l]));
  return (
    <div className="grid gap-5">
      <Notice>Look at what was reported, decide, and say why. Removing takes effect straight away. On a past project it takes off the wording and photos; the facts, figures and problems stay. On an operator profile it takes off the pictures and the “About you” words. If an update went to several loans, its wording and photos go from all of them; the percentage, delay and budget stay. An update and its corrections are removed separately. On a request for more time, the dates and answer stay. Never tell the person reported who reported them.</Notice>
      {sp.done && <Notice>Saved. The person who reported it has been told you looked at it.</Notice>}
      {sp.error && <Notice kind="warn">Not saved. Give a reason of 5 to 1,000 characters, and check nobody has answered it already.</Notice>}
      {error && <Notice kind="warn">Reports could not be loaded.</Notice>}
      <h2 className="font-semibold">To answer ({open.length})</h2>
      {open.map((r) => (
        <Card key={r.id}>
          <p className="font-semibold">
            {WHAT[r.target_type]}
            {listingById.get(r.target_id) ? `: ${listingById.get(r.target_id)!.title}` : ""}
          </p>
          <p className="text-sm text-ink-500">Reported {formatDateTime(r.created_at)}</p>
          {listingById.get(r.target_id)?.summary && <blockquote className="mt-3 break-words rounded-md bg-paper p-3 text-sm">{listingById.get(r.target_id)!.summary}</blockquote>}
          {r.quoted && <blockquote className="mt-3 whitespace-pre-line break-words rounded-md bg-paper p-3 text-sm">{r.quoted}</blockquote>}
          {photos?.some((x) => x.project_id === r.target_id) && (
            <div className="mt-3 text-sm">
              <p className="font-semibold">Photos (each opening is logged)</p>
              <ul className="list-disc pl-5">
                {photos
                  .filter((x) => x.project_id === r.target_id)
                  .map((x) => (
                    <li key={x.id} className="break-words">
                      <a href={`/admin/photos/${x.id}`} target="_blank" rel="noreferrer" className="underline">
                        {x.caption}
                      </a>
                    </li>
                  ))}
              </ul>
            </div>
          )}
          {(r.target_type === "operator" || r.target_type === "listing") && <StaffPictures pictures={showcase?.filter((x) => (r.target_type === "listing" ? x.listing_id === r.target_id : x.kind !== "listing" && x.operator_id === r.target_id)) ?? []} />}
          {updatePhotos?.some((x) => x.update_id === r.target_id) && (
            <div className="mt-3 text-sm">
              <p className="font-semibold">Photos sent with it (each opening is logged)</p>
              <ul className="list-disc pl-5">
                {updatePhotos
                  .filter((x) => x.update_id === r.target_id)
                  .map((x) => (
                    <li key={x.photo_id} className="break-words">
                      <a href={`/admin/photos/updates/${x.photo_id}`} target="_blank" rel="noreferrer" className="underline">
                        {x.caption}
                      </a>
                    </li>
                  ))}
              </ul>
            </div>
          )}
          <p className="mt-3 break-words text-sm">{r.reason}</p>
          <form action={decideReportAction} className="mt-4 grid gap-2">
            <input type="hidden" name="reportId" value={r.id} />
            <label htmlFor={`note-${r.id}`} className="text-sm font-semibold">
              Your reason (kept; if you take down a listing, the operator sees this)
            </label>
            <textarea id={`note-${r.id}`} name="note" required minLength={5} maxLength={1000} rows={2} className="control" />
            <div className="flex flex-wrap gap-2">
              <Button type="submit" name="outcome" value="removed" variant="danger" size="sm">
                Remove it
              </Button>
              <Button type="submit" name="outcome" value="no_action" variant="secondary" size="sm">
                Leave it up
              </Button>
            </div>
          </form>
        </Card>
      ))}
      <h2 className="font-semibold">Answered ({done.length})</h2>
      {done.map((r) => (
        <Card key={r.id} className="text-sm">
          <p className="font-semibold">
            {WHAT[r.target_type]}: {r.status === "removed" ? "removed" : "left up"} {formatDateTime(r.decided_at)}
          </p>
          <p className="break-words">{r.staff_note}</p>
        </Card>
      ))}
    </div>
  );
}

export default function ReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  return (
    <>
      <PageHeader title="Reports from members" />
      <Suspense fallback={<PageSkeleton />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}
