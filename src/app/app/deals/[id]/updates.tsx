import Image from "next/image";
import Link from "next/link";
import { budgetLine } from "@/lib/budget";
import type { DealParty, DealUpdateExtrasRow } from "@/lib/database.types";
import { formatDate, formatDateTime } from "@/lib/format";
import type { ServerSupabase } from "@/lib/supabase/server";
import { ActionForm } from "@/components/action-form";
import { BudgetSummary } from "@/components/budget";
import { ReportForm } from "@/components/report-form";
import { ReviewText } from "@/components/review-text";
import { MonthlyFactsList } from "@/components/monthly-facts";
import { REVIEW_POINTS } from "@/lib/reviews";
import { monthLabel } from "@/lib/track-record";
import { Button, Card, Field, Notice, SectionTitle } from "@/components/ui";
import { correctUpdateAction, postUpdateAction, replyToReviewAction, reportUpdateOrReviewAction, writeReviewAction } from "../update-actions";

function UpdatePictures({ photos }: { photos: DealUpdateExtrasRow["photos"] }) {
  const gone = photos.filter((p) => p.removed_at);
  const shown = photos.filter((p) => !p.removed_at);
  return (
    <>
      {shown.length > 0 && (
        <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3" aria-label="Photos sent with this update">
          {shown.map((p) => (
            <li key={p.id} className="grid content-start gap-1.5">
              <Image src={`/app/photos/updates/${p.id}`} alt={`Photo: ${p.caption}`} width={480} height={360} unoptimized className="aspect-[4/3] w-full rounded-lg bg-ink-100 object-cover" />
              <span className="break-words text-ink-700">{p.caption}</span>
            </li>
          ))}
        </ul>
      )}
      {gone.length > 0 && <p className="mt-2 text-xs text-ink-500">{gone.length === 1 ? "A photo sent with this update was" : `${gone.length} photos sent with this update were`} removed later.</p>}
    </>
  );
}

/** The operator's own progress reports. Corrected underneath, never edited. */
export async function ProgressUpdates({ supabase, dealId, me }: { supabase: ServerSupabase; dealId: string; me: DealParty }) {
  const [{ data, error }, { data: extras }, { data: place }, { data: monthly }] = await Promise.all([
    supabase.from("deal_updates").select("*").eq("deal_id", dealId).order("created_at", { ascending: false }),
    supabase.rpc("deal_update_extras", { p_deal_id: dealId }),
    // Only the operator can read this: a lender is never told that a loan shares its property with others.
    me === "operator" ? supabase.from("property_loans").select("property_id").eq("deal_id", dealId).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("monthly_updates").select("deal_update_id, deal_id, month, facts").eq("deal_id", dealId),
  ]);
  const monthOf = new Map((monthly ?? []).map((m) => [m.deal_update_id, m]));
  const extraOf = new Map((extras ?? []).map((x) => [x.deal_update_id, x]));
  const updates = data?.filter((u) => !u.corrects) ?? [];
  const correctionsOf = (id: string) => (data ?? []).filter((c) => c.corrects === id).reverse();
  const removed = "Our staff removed this wording.";
  return (
    <Card>
      <SectionTitle>Progress updates</SectionTitle>
      <p className="mb-4 text-sm text-ink-700">Written by the operator and not checked by us. The operator can correct an update, but cannot change or delete its words or figures. Photos can be added for 7 days, or removed later.
        {me === "investor" && " This record covers your loan only: ask the operator about any other borrowing on the property."}
      </p>
      {place && (
        <p className="mb-4 text-sm">
          This loan is on one of your properties.{" "}
          <Link href={`/app/properties/${place.property_id}`} className="font-semibold underline">
            Send one update to every loan on it
          </Link>
        </p>
      )}
      {updates.some((u) => extraOf.get(u.id)?.budget_pounds != null) && (
        <div className="mb-5">
          <BudgetSummary oneLoan rows={updates.map((u) => ({ created_at: u.created_at, budget_pounds: extraOf.get(u.id)?.budget_pounds ?? null, spent_pounds: extraOf.get(u.id)?.spent_pounds ?? null }))} />
        </div>
      )}
      {error ? (
        <Notice kind="warn">Updates could not be loaded. Please try again.</Notice>
      ) : updates.length ? (
        <ol className="grid gap-5" aria-label="Progress updates">
          {updates.map((u) => (
            <li key={u.id} className="text-sm">
              {monthOf.has(u.id) && <p className="font-semibold text-ink-900">Update for {monthLabel(monthOf.get(u.id)!.month)}</p>}
              <p>
                <span className="font-semibold">{u.percent_done}% complete</span>
                {u.delay_months ? <span className="font-semibold text-amber-700">, {u.delay_months === 1 ? "1 month" : `${u.delay_months} months`} late</span> : null}{" "}
                <span className="text-ink-500">{formatDateTime(u.created_at)}</span>
              </p>
              {extraOf.get(u.id)?.budget_pounds != null && <p className="mt-1 text-ink-700">{budgetLine(extraOf.get(u.id)!.budget_pounds!, extraOf.get(u.id)!.spent_pounds!)}</p>}
              <p className="mt-1 whitespace-pre-line break-words text-ink-700">{u.removed_at ? removed : u.body}</p>
              {monthOf.has(u.id) && (
                <div className="mt-2">
                  <MonthlyFactsList facts={monthOf.get(u.id)!.facts} sent />
                </div>
              )}
              <UpdatePictures photos={extraOf.get(u.id)?.photos ?? []} />
              {correctionsOf(u.id).map((c) => (
                <div key={c.id} className="mt-2 border-l-2 border-line pl-3">
                  <p>
                    <span className="font-semibold">Correction</span> <span className="text-ink-500">{formatDateTime(c.created_at)}</span>
                  </p>
                  <p className="whitespace-pre-line break-words text-ink-700">{c.removed_at ? removed : c.body}</p>
                  {me === "investor" && !c.removed_at && <ReportForm action={reportUpdateOrReviewAction} hidden={{ dealId, kind: "update", id: c.id }} what="this correction" compact />}
                </div>
              ))}
              {me === "operator" ? (
                <details className="fold mt-2">
                  <summary>Correct this update</summary>
                  <ActionForm action={correctUpdateAction} label={`Correct the update of ${formatDate(u.created_at)}`} className="mt-3 max-w-xl">
                    <input type="hidden" name="dealId" value={dealId} />
                    <input type="hidden" name="updateId" value={u.id} />
                    <label className="grid gap-1.5 font-semibold">
                      What should it have said?
                      <textarea name="body" rows={2} maxLength={1000} className="control" />
                    </label>
                    <div>
                      <Button type="submit" variant="secondary" size="sm">
                        Add correction
                      </Button>
                    </div>
                  </ActionForm>
                </details>
              ) : (
                !u.removed_at && <ReportForm action={reportUpdateOrReviewAction} hidden={{ dealId, kind: "update", id: u.id }} what="this update" compact />
              )}
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-ink-500">No updates yet.</p>
      )}
      {me === "operator" && (
        <ActionForm action={postUpdateAction} label="Post an update" className="mt-5 border-t border-line pt-5">
          <input type="hidden" name="dealId" value={dealId} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Work complete (%)" name="percent" inputMode="numeric" />
            <Field label="Running late by (months)" name="delay" inputMode="numeric" defaultValue="0" hint="0 if on time. A delay stays on the record." />
          </div>
          <Field label="What has happened" name="body" as="textarea" rows={3} hint="Leave out names, addresses and bank details." />
          <div>
            <Button type="submit">Post update</Button>
          </div>
        </ActionForm>
      )}
    </Card>
  );
}

/** One review each, only once both sides have confirmed repayment. */
export async function LoanReviews({ repaid, supabase, dealId, me, theirName }: { repaid: boolean; supabase: ServerSupabase; dealId: string; me: DealParty; theirName: string }) {
  const [{ data: reviews, error }, { data: canReview }, { data: waiting }] = await Promise.all([supabase.from("deal_reviews").select("*").eq("deal_id", dealId).order("created_at"), supabase.rpc("can_review_deal", { p_deal_id: dealId }), supabase.rpc("review_waiting", { p_deal_id: dealId })]);
  const hidden = waiting?.[0];
  // Before the loan is repaid there is nothing to show. A review, once written, never leaves the page.
  if (!repaid && !error && !hidden && !reviews?.length && !canReview) return null;
  return (
    <Card id="reviews">
      <SectionTitle>Reviews</SectionTitle>
      {error && <Notice kind="warn">Reviews could not be loaded. Please try again.</Notice>}
      {hidden && (
        <div className="mb-5">
          {hidden.written_by === me ? (
            <Notice title="Your review is in">
              {theirName} knows you have written one, but cannot read it yet. It opens to them when they write theirs, or on {formatDate(hidden.opens_at)}.
            </Notice>
          ) : (
            <Notice title={`${theirName} has written a review of you`}>
              You can read it as soon as you write yours, or on {formatDate(hidden.opens_at)}. After that you can still write one, but it will say it was written after theirs could be read.
            </Notice>
          )}
        </div>
      )}
      {reviews?.length ? (
        <ul className="grid gap-5" aria-label="Reviews">
          {reviews.map((r) => {
            const mine = r.written_by === me;
            return (
              <li key={r.id}>
                <p className="text-sm font-semibold">{mine ? "Your review" : `${theirName}'s review of you`}</p>
                <ReviewText writtenBy={r.written_by} scores={r.scores} afterOpening={r.written_after_opening} rating={r.rating} body={r.body} removed={Boolean(r.removed_at)} when={formatDate(r.created_at)} reply={r.reply} replyRemoved={Boolean(r.reply_removed_at)} replyFrom={mine ? theirName : "You"} />
                {!mine && !r.replied_at && (
                  <ActionForm action={replyToReviewAction} label="Reply to this review" className="mt-3 max-w-xl">
                    <input type="hidden" name="dealId" value={dealId} />
                    <input type="hidden" name="reviewId" value={r.id} />
                    <label className="grid gap-1.5 text-sm font-semibold">
                      Your reply
                      <textarea name="body" rows={2} maxLength={500} className="control" />
                    </label>
                    <p className="text-sm text-ink-500">You can reply once, and it cannot be changed.</p>
                    <div>
                      <Button type="submit" variant="secondary" size="sm">
                        Send reply
                      </Button>
                    </div>
                  </ActionForm>
                )}
                {!mine && !r.removed_at && <ReportForm action={reportUpdateOrReviewAction} hidden={{ dealId, kind: "review", id: r.id }} what="this review" compact />}
              </li>
            );
          })}
        </ul>
      ) : (
        !canReview && <p className="text-sm text-ink-500">Reviews open once you have both confirmed that the capital and interest were repaid.</p>
      )}
      {canReview && (
        <ActionForm action={writeReviewAction} label="Write a review" className={reviews?.length ? "mt-5 border-t border-line pt-5" : undefined}>
          <input type="hidden" name="dealId" value={dealId} />
          <input type="hidden" name="side" value={me} />
          <fieldset>
            <legend className="text-sm font-semibold">Score each point, 5 is best</legend>
            <div className="mt-2 grid gap-x-8 gap-y-2 sm:grid-cols-2">
              {REVIEW_POINTS[me].map(([key, label]) => (
                <label key={key} className="flex items-center justify-between gap-3 text-sm">
                  {label}
                  <select name={`score_${key}`} defaultValue="" className="control w-28">
                    <option value="">Choose</option>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="text-sm font-semibold">Overall, 5 is best</legend>
            <div className="mt-2 flex flex-wrap gap-4">
              {[1, 2, 3, 4, 5].map((n) => (
                <label key={n} className="flex items-center gap-1.5 text-sm">
                  <input type="radio" name="rating" value={n} className="h-4 w-4 accent-ink-900" />
                  {n}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="grid gap-1.5 text-sm font-semibold">
            How did it go?
            <textarea name="body" rows={3} maxLength={1000} className="control" />
          </label>
          <p className="text-sm text-ink-500">
            {me === "investor" ? "Other investors may see this on the operator's profile, without your name or the loan." : "Only the two of you see this."} It cannot be changed or deleted, so leave out names, addresses and anything private. Neither of you can read the other&apos;s review until both are written, or 30 days after the first.
          </p>
          <div>
            <Button type="submit">Post review</Button>
          </div>
        </ActionForm>
      )}
    </Card>
  );
}
