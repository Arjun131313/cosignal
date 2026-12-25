import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { budgetLine } from "@/lib/budget";
import { formatDate, formatDateTime, formatPounds } from "@/lib/format";
import { isUuid } from "@/lib/ids";
import { requireMember } from "@/lib/session";
import { ActionForm } from "@/components/action-form";
import { BudgetSummary } from "@/components/budget";
import { TonePill } from "@/components/deal-ui";
import { Button, Card, Field, Notice, PageHeader, PageSkeleton, SectionTitle, buttonClass } from "@/components/ui";
import { Parts } from "@/components/tabs";
import { correctPropertyUpdateAction, deletePropertyAction, postPropertyUpdateAction, savePropertyAction, setLoanPropertyAction } from "../actions";
import { UpdatePhotos } from "../photos";

export const metadata: Metadata = { title: "Property" };

const WEEK = 7 * 86_400_000;
const REMOVED = "Our staff removed this wording.";

async function Content({ params }: PageProps<"/app/properties/[id]">) {
  const { id } = await params;
  const { supabase } = await requireMember(`/app/properties/${encodeURIComponent(id)}`);
  if (!isUuid(id)) notFound();
  const { data: property } = await supabase.from("properties").select("*").eq("id", id).maybeSingle();
  if (!property) notFound();
  const [{ data: placed }, { data: deals }, { data: amounts }, { data: updates }] = await Promise.all([
    supabase.from("property_loans").select("deal_id, property_id"),
    supabase.from("my_deals").select("*").eq("my_side", "operator").neq("status", "withdrawn").order("created_at", { ascending: false }),
    supabase.rpc("my_repayments"),
    supabase.from("property_updates").select("*").eq("property_id", id).order("created_at", { ascending: false }),
  ]);
  const updateIds = (updates ?? []).map((u) => u.id);
  const [{ data: sent }, { data: photos }] = updateIds.length
    ? await Promise.all([
        supabase.from("property_update_loans").select("*").in("property_update_id", updateIds),
        supabase.from("property_photos").select("id, property_update_id, caption, ready_at, removed_at").in("property_update_id", updateIds).order("created_at"),
      ])
    : [{ data: [] }, { data: [] }];
  // The words are the same on every loan, so read them from one copy of each update.
  const copyOf = new Map((sent ?? []).map((s) => [s.property_update_id, s.deal_update_id]));
  const copies = [...copyOf.values()];
  const { data: words } = copies.length ? await supabase.from("deal_updates").select("*").or(`id.in.(${copies.join(",")}),corrects.in.(${copies.join(",")})`).order("created_at") : { data: [] };

  const placeOf = new Map((placed ?? []).map((l) => [l.deal_id, l.property_id]));
  const here = (deals ?? []).filter((d) => placeOf.get(d.id) === id);
  const free = (deals ?? []).filter((d) => !placeOf.has(d.id));
  const amountOf = new Map((amounts ?? []).map((a) => [a.deal_id, a]));
  const isRepaid = (dealId: string) => amountOf.get(dealId)?.outcome.startsWith("repaid") ?? false;
  const targets = here.filter((d) => d.status === "active" && !isRepaid(d.id));
  const recorded = here.reduce((t, d) => t + Number(amountOf.get(d.id)?.amount_pounds ?? 0), 0);
  // eslint-disable-next-line react-hooks/purity -- read once per request, inside Suspense
  const now = Date.now();

  const loansPart = {
    id: "loans",
    label: "Loans",
    content: (
        <Card>
          <SectionTitle aside={here.length > 0 && <span className="text-sm text-ink-500">{formatPounds(recorded)} recorded in total</span>}>Loans on this property</SectionTitle>
          {here.length ? (
            <ul className="divide-y divide-line" aria-label="Loans on this property">
              {here.map((d) => {
                const a = amountOf.get(d.id);
                return (
                  <li key={d.id} className="flex flex-col gap-2 py-3 first:pt-0 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 text-sm">
                      <Link href={`/app/deals/${d.id}`} className="break-words font-semibold text-ink-900 underline-offset-4 hover:underline">
                        {d.title}
                      </Link>
                      <p className="text-ink-700">
                        {d.counterparty_name ?? "Lender has not joined yet"}
                        {a ? `, ${formatPounds(Number(a.amount_pounds))}, due ${formatDate(a.due_on)}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {isRepaid(d.id) ? <TonePill tone="signal">Repaid</TonePill> : a?.outcome === "overdue" ? <TonePill tone="rust">Past due</TonePill> : d.status === "invited" ? <TonePill tone="neutral">Waiting to join</TonePill> : null}
                      <ActionForm action={setLoanPropertyAction} label={`Take ${d.title} off this property`}>
                        <input type="hidden" name="dealId" value={d.id} />
                        <Button type="submit" size="sm" variant="ghost">
                          Take off<span className="sr-only">: {d.title}</span>
                        </Button>
                      </ActionForm>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-ink-700">No loans here yet.</p>
          )}
          {free.length > 0 ? (
            <ActionForm action={setLoanPropertyAction} label="Put a loan on this property" className="mt-4 border-t border-line pt-4">
              <input type="hidden" name="propertyId" value={id} />
              <label className="grid max-w-md gap-1.5 text-sm font-semibold">
                Add a loan you have already recorded
                <select name="dealId" className="control">
                  {free.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                      {d.counterparty_name ? `, ${d.counterparty_name}` : ""}
                    </option>
                  ))}
                </select>
              </label>
              <div>
                <Button type="submit" variant="secondary">
                  Add loan
                </Button>
              </div>
            </ActionForm>
          ) : (
            <Link href="/app/deals/new" className={buttonClass("secondary", "md", "mt-4")}>
              Record a loan
            </Link>
          )}
        </Card>
    ),
  };
  const updatesPart = {
    id: "updates",
    label: "Updates",
    content: (
      <div className="grid gap-5">
        <Card>
          <SectionTitle>Send an update</SectionTitle>
          <BudgetSummary rows={updates ?? []} />
          {targets.length ? (
            <ActionForm action={postPropertyUpdateAction} label="Send an update" className={updates?.length ? "mt-4" : undefined}>
              <input type="hidden" name="propertyId" value={id} />
              <p className="text-sm text-ink-700">
                Goes to {targets.length === 1 ? "1 loan" : `${targets.length} loans`}, as an ordinary progress update on each. You can correct the words and figures underneath, but never change or delete them. You can add photos for 7 days. If you delete one, lenders see that a photo was removed.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Work complete (%)" name="percent" inputMode="numeric" />
                <Field label="Running late by (months)" name="delay" inputMode="numeric" defaultValue="0" hint="0 if on time. A delay stays on the record." />
                <Field label="Budget for the works (£)" name="budget" inputMode="numeric" hint="Leave both empty if you would rather not say." />
                <Field label="Spent so far (£)" name="spent" inputMode="numeric" hint="If the budget changes, each lender also sees the first one they were sent." />
              </div>
              <Field label="What has happened" name="body" as="textarea" rows={3} hint="The same words go to every lender. Leave out names, addresses, bank details and anything about other lenders." />
              <div>
                <Button type="submit">Send update</Button>
              </div>
            </ActionForm>
          ) : (
            <p className="text-sm text-ink-700">You can send an update once a lender has joined a loan here. Loans you have both confirmed as repaid are left out.</p>
          )}
        </Card>

        {updates && updates.length > 0 && (
          <Card>
            <SectionTitle>Updates sent</SectionTitle>
            <ol className="grid gap-6" aria-label="Updates sent">
              {updates.map((u) => {
                const copy = words?.find((w) => w.id === copyOf.get(u.id));
                const pictures = (photos ?? []).filter((x) => x.property_update_id === u.id && !x.removed_at);
                const recipients = sent?.filter((s) => s.property_update_id === u.id).length ?? 0;
                const recent = now - Date.parse(u.created_at) < WEEK && !copy?.removed_at;
                return (
                  <li key={u.id} className="text-sm">
                    <p>
                      <span className="font-semibold">{u.percent_done}% complete</span>
                      {u.delay_months ? <span className="font-semibold text-amber-700">, {u.delay_months === 1 ? "1 month" : `${u.delay_months} months`} late</span> : null}{" "}
                      <span className="text-ink-500">
                        {formatDateTime(u.created_at)}, sent to {recipients === 1 ? "1 loan" : `${recipients} loans`}
                      </span>
                    </p>
                    {u.budget_pounds !== null && u.spent_pounds !== null && <p className="mt-1 text-ink-700">{budgetLine(u.budget_pounds, u.spent_pounds)}</p>}
                    <p className="mt-1 whitespace-pre-line break-words text-ink-700">{copy?.removed_at ? REMOVED : copy?.body}</p>
                    {words
                      ?.filter((w) => copy && w.corrects === copy.id)
                      .map((c) => (
                        <div key={c.id} className="mt-2 border-l-2 border-line pl-3">
                          <p>
                            <span className="font-semibold">Correction</span> <span className="text-ink-500">{formatDateTime(c.created_at)}</span>
                          </p>
                          <p className="whitespace-pre-line break-words text-ink-700">{c.removed_at ? REMOVED : c.body}</p>
                        </div>
                      ))}
                    {(pictures.length > 0 || recent) && (
                      <details className="fold mt-2" open={pictures.length > 0}>
                        <summary>Photos{pictures.length ? ` (${pictures.length})` : ""}</summary>
                        <div className="mt-3">
                          <UpdatePhotos updateId={u.id} pictures={pictures} closed={!recent} />
                        </div>
                      </details>
                    )}
                    <details className="fold mt-2">
                      <summary>Correct this update</summary>
                      <ActionForm action={correctPropertyUpdateAction} label={`Correct the update of ${formatDateTime(u.created_at)}`} className="mt-3 max-w-xl">
                        <input type="hidden" name="updateId" value={u.id} />
                        <label className="grid gap-1.5 font-semibold">
                          What should it have said?
                          <textarea name="body" rows={2} maxLength={1000} className="control" />
                        </label>
                        <div>
                          <Button type="submit" variant="secondary" size="sm">
                            Send correction to every loan
                          </Button>
                        </div>
                      </ActionForm>
                    </details>
                  </li>
                );
              })}
            </ol>
          </Card>
        )}
        <Notice>What you say here is self-reported, and lenders are told so. We never hold or move money.</Notice>
      </div>
    ),
  };
  const detailsPart = {
    id: "details",
    label: "Name and town",
    content: (
        <Card>
            <ActionForm action={savePropertyAction} label="Change the name or town" className="max-w-xl" keepValues>
              <input type="hidden" name="propertyId" value={id} />
              <Field label="Name" name="name" defaultValue={property.name} />
              <Field label="Town" name="town" defaultValue={property.town} />
              <div>
                <Button type="submit" variant="secondary">
                  Save
                </Button>
              </div>
            </ActionForm>
          {!updates?.length && (
            <ActionForm action={deletePropertyAction} label="Delete this property" className="mt-4 border-t border-line pt-4">
              <input type="hidden" name="propertyId" value={id} />
              <p className="text-sm text-ink-700">You can delete it while no update has been sent. The loan records are not touched.</p>
              <div>
                <Button type="submit" variant="danger" size="sm">
                  Delete this property
                </Button>
              </div>
            </ActionForm>
          )}
        </Card>
    ),
  };

  return (
    <>
      <PageHeader title={property.name} trail={[{ href: "/app/properties", label: "Properties" }]} sub={`${property.town}. Only you see this page: each lender sees the updates on their own loan, and is not told about the others.`} />
      <Parts label="Parts of this property" parts={targets.length || updates?.length ? [updatesPart, loansPart, detailsPart] : [loansPart, updatesPart, detailsPart]} />
    </>
  );
}

export default function PropertyPage(props: PageProps<"/app/properties/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton label="Loading the property" />}>
      <Content {...props} />
    </Suspense>
  );
}
