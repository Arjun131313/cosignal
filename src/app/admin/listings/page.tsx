import type { Metadata } from "next";
import { businessLabel } from "@/lib/business";
import { Suspense } from "react";
import { formatDateTime, humaniseStatus } from "@/lib/format";
import { paperDetails } from "@/lib/member-introductions";
import { requireMember } from "@/lib/session";
import { ListingFacts } from "@/components/listing-facts";
import { Button, Card, Notice, PageHeader, PageSkeleton } from "@/components/ui";
import { StaffPictures } from "@/components/staff-pictures";
import { reviewListingAction } from "./actions";

export const metadata: Metadata = { title: "Listings to check" };

async function Content({ searchParams }: { searchParams: PageProps<"/admin/listings">["searchParams"] }) {
  const { supabase } = await requireMember("/admin/listings");
  const sp = await searchParams;
  const { data, error } = await supabase.rpc("listing_review_queue");
  const ids = data?.map((r) => r.listing.id) ?? [];
  const { data: files } = ids.length ? await supabase.from("listing_files").select("id, listing_id, kind, file_name, made_by, dated_on, expires_on").in("listing_id", ids).not("ready_at", "is", null).is("removed_at", null) : { data: [] };
  const { data: pictures } = ids.length ? await supabase.rpc("operator_pictures_for", { p_operator_ids: [], p_listing_ids: ids }) : { data: [] };
  return (
    <div className="grid gap-6">
      <Notice>
        Check that the wording promises nothing, any company matches the operator (a trading name cannot be checked, so do not record it as checked), the figures add up, and no file holds identity papers or bank details. Open every photo: no people, number plates, house numbers or paperwork. You are not judging whether the project is a good one. Publishing does not show a listing to real investors while listings are switched off.
      </Notice>
      {sp.done && <Notice>{sp.done === "published" ? "Published. The operator has been told." : "Sent back. The operator can see your reason."}</Notice>}
      {sp.error && <Notice kind="warn">Not saved. Give a reason of 5 to 1,000 characters, and check the listing is still waiting.</Notice>}
      {error && <Notice kind="warn">The list could not be loaded.</Notice>}
      {data?.length === 0 && <p className="text-sm text-ink-700">Nothing waiting.</p>}
      {data?.map((r) => (
        <section key={r.listing.id} aria-label={r.listing.title} className="grid gap-3 border-t border-line pt-6">
          <h2 className="break-words text-xl font-semibold">{r.listing.title}</h2>
          <p className="text-sm text-ink-700">
            {r.operator_name}, sent {formatDateTime(r.listing.updated_at)}
            {r.sandbox ? ". Test login with made-up details." : "."}
          </p>
          <p className="text-sm text-ink-700">
            {r.company_name
              ? `${r.company_name} (${r.company_number}), ${humaniseStatus(r.company_status).toLowerCase()}. ${r.has_insolvency_history ? "Insolvency history on record. " : ""}${r.accounts_overdue ? "Accounts overdue. " : ""}${r.director_match ? "A current director's name matches the operator; names can be shared." : "No current director's name matches the operator."}`
              : r.business_type && r.business_type !== "limited_company"
                ? `${businessLabel(r.business_type)}, trading as ${r.trading_name} since ${r.trading_since}, at ${r.business_address}. Typed in by the operator; there is no Companies House record to compare.`
                : "No company linked."}{" "}
            {r.companies_checked && r.companies_checked !== r.company_number && `Company numbers this member has checked here: ${r.companies_checked}. If one is missing above, ask why.`}
          </p>
          <ListingFacts listing={r.listing} />
          <StaffPictures pictures={pictures?.filter((x) => x.listing_id === r.listing.id) ?? []} />
          <div className="text-sm">
            <h3 className="font-semibold">Files (each opening is logged)</h3>
            <ul>
              {files
                ?.filter((f) => f.listing_id === r.listing.id)
                .map((f) => (
                  <li key={f.id} className="break-words">
                    <a href={`/admin/files/${f.id}`} className="underline">
                      {f.file_name}
                    </a>{" "}
                    <span className="text-ink-500">
                      {f.kind}
                      {paperDetails(f)}
                    </span>
                  </li>
                ))}
            </ul>
            {!files?.some((f) => f.listing_id === r.listing.id) && <p className="text-ink-500">None.</p>}
          </div>
          <Card>
            <form action={reviewListingAction} className="grid gap-3">
              <input type="hidden" name="listingId" value={r.listing.id} />
              <label htmlFor={`reason-${r.listing.id}`} className="text-sm font-semibold">
                What you checked, or what needs changing (kept permanently, and the operator sees it)
              </label>
              <textarea id={`reason-${r.listing.id}`} name="reason" required minLength={5} maxLength={1000} rows={2} className="control" />
              <div className="flex flex-wrap gap-2">
                <Button type="submit" name="outcome" value="published">
                  Checked: publish
                </Button>
                <Button type="submit" name="outcome" value="changes_requested" variant="secondary">
                  Send back for changes
                </Button>
              </div>
            </form>
          </Card>
        </section>
      ))}
    </div>
  );
}

export default function AdminListingsPage({ searchParams }: PageProps<"/admin/listings">) {
  return (
    <>
      <PageHeader title="Listings to check" />
      <Suspense fallback={<PageSkeleton />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}
