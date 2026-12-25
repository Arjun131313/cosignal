import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import type { FoundListingRow, FoundOperatorRow, SavedItemRow, ShortlistRow } from "@/lib/database.types";
import { COMPARE_MAX, describeSearch, searchHref, storedFilters } from "@/lib/discover";
import { formatDate, formatPounds } from "@/lib/format";
import { requireMember } from "@/lib/session";
import { ActionForm } from "@/components/action-form";
import { discoverGate } from "@/components/discover-gate";
import { Button, Card, Field, PageHeader, PageSkeleton, SectionTitle, buttonClass } from "@/components/ui";
import { changeSearchAction, clearHistoryAction, compareAction, createShortlistAction, deleteShortlistAction, keepAction, unsaveAction } from "../discover/actions";

export const metadata: Metadata = { title: "Saved" };

type Seen = { name: string; href: string; about: string } | null;

function SavedRow({ item, seen, lists, on }: { item: SavedItemRow; seen: Seen; lists: ShortlistRow[]; on: Set<string> }) {
  const kind = item.listing_id ? "project" : "operator";
  const name = seen?.name ?? `This ${kind} is no longer available to you`;
  const about = seen?.name ?? `${kind} saved on ${formatDate(item.created_at)}`;
  return (
    <li className="px-5 py-4 sm:px-6">
      {seen ? (
        <Link href={seen.href} className="break-words font-semibold text-ink-900 underline-offset-4 hover:underline">
          {seen.name}
        </Link>
      ) : (
        <p className="font-semibold text-ink-700">{name}</p>
      )}
      <p className="mt-0.5 text-sm text-ink-600">{`${seen ? `${seen.about}. ` : ""}Saved ${formatDate(item.created_at)}.`}</p>
      {item.note && <p className="mt-2 whitespace-pre-line break-words text-sm text-ink-900">{item.note}</p>}
      <div className="mt-2 flex flex-wrap items-start gap-3">
        <details className="fold min-w-0 flex-1">
          <summary>
            Note and shortlists<span className="sr-only">: {about}</span>
          </summary>
          <ActionForm action={keepAction} label={`Note and shortlists: ${about}`} className="mt-3" keepValues>
            <input type="hidden" name="kind" value={kind} />
            <input type="hidden" name="savedId" value={item.id} />
            <input type="hidden" name="target" value={item.listing_id ?? item.operator_id!} />
            <div className="grid gap-1.5 text-sm font-semibold">
              <label htmlFor={`note-${item.id}`}>Private note</label>
              <textarea id={`note-${item.id}`} name="note" rows={3} maxLength={2000} defaultValue={item.note} className="control" />
            </div>
            {lists.length > 0 && (
              <fieldset>
                <legend className="text-sm font-semibold">Shortlists</legend>
                <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
                  {lists.map((l) => (
                    <label key={l.id} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" name="lists" value={l.id} defaultChecked={on.has(l.id)} className="h-4 w-4 accent-ink-900" />
                      {l.name}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            <div>
              <Button type="submit" variant="secondary" size="sm">
                Save
              </Button>
            </div>
          </ActionForm>
        </details>
        <ActionForm action={unsaveAction} label={`Remove ${about}`} keepValues>
          <input type="hidden" name="savedId" value={item.id} />
          <Button type="submit" variant="ghost" size="sm">
            Remove<span className="sr-only">: {about}</span>
          </Button>
        </ActionForm>
      </div>
    </li>
  );
}

async function Content() {
  const { supabase, ctx } = await requireMember("/app/saved");
  const [{ blocked }, { data: items }, { data: lists }, { data: onLists }, { data: searches }, { data: views }] = await Promise.all([
    discoverGate(supabase, ctx),
    supabase.from("saved_items").select("*").order("created_at", { ascending: false }),
    supabase.from("shortlists").select("*").order("name"),
    supabase.from("shortlist_items").select("*"),
    supabase.from("saved_searches").select("*").order("created_at", { ascending: false }),
    supabase.from("recent_views").select("*").order("viewed_at", { ascending: false }),
  ]);
  const saved = items ?? [];
  // Someone whose approval has ended can still read and remove their own notes. The names are gone.
  if (blocked && !saved.length && !searches?.length) return blocked;
  const listingIds = [...new Set([...saved.map((s) => s.listing_id), ...(views ?? []).map((v) => v.listing_id)])].filter((x): x is string => x !== null);
  const operatorIds = saved.map((s) => s.operator_id).filter((x): x is string => x !== null);
  // At most 100 come back for one question, so ask in batches: nothing saved is called unavailable by mistake.
  const batches = (ids: string[]) => Array.from({ length: Math.ceil(ids.length / 100) }, (_, i) => ids.slice(i * 100, i * 100 + 100));
  const [projects, operators] = await Promise.all([
    Promise.all(batches(listingIds).map((p_ids) => supabase.rpc("search_listings", { p_ids }))),
    Promise.all(batches(operatorIds).map((p_ids) => supabase.rpc("search_operators", { p_ids }))),
  ]);
  const project = new Map<string, FoundListingRow>(projects.flatMap((r) => r.data ?? []).map((l) => [l.id, l]));
  const operator = new Map<string, FoundOperatorRow>(operators.flatMap((r) => r.data ?? []).map((o) => [o.id, o]));
  const failed = [...projects, ...operators].some((r) => r.error);
  const seen = (s: SavedItemRow): Seen => {
    const l = s.listing_id && project.get(s.listing_id);
    if (l) return { name: l.title, href: `/app/discover/${l.id}`, about: `${l.town}, seeking ${formatPounds(l.funding_sought)} over ${l.duration_months} months. Self-reported` };
    const o = s.operator_id && operator.get(s.operator_id);
    return o ? { name: o.full_name ?? "Operator", href: `/operators/${o.id}`, about: [o.company_name, o.location].filter(Boolean).join(", ") || "Operator" } : null;
  };
  const listsOf = (id: string) => new Set((onLists ?? []).filter((x) => x.saved_id === id).map((x) => x.shortlist_id));
  const group = (title: string, rows: SavedItemRow[], empty: string) => (
    <section>
      <h2 className="font-display text-xl text-ink-900">{title}</h2>
      {rows.length ? (
        <Card flush className="mt-3">
          <ul className="divide-y divide-line" aria-label={title}>
            {rows.map((s) => (
              <SavedRow key={s.id} item={s} seen={seen(s)} lists={lists ?? []} on={listsOf(s.id)} />
            ))}
          </ul>
        </Card>
      ) : (
        <p className="mt-2 text-sm text-ink-700">{empty}</p>
      )}
    </section>
  );
  if (failed) return <Card className="text-sm text-ink-700">What you saved could not be loaded. Nothing has been lost. Please try again.</Card>;
  const recent = (views ?? []).flatMap((v) => project.get(v.listing_id) ?? []).slice(0, 8);
  return (
    <div className="grid gap-8 [&>*]:min-w-0">
      {blocked}
      {group("Projects", saved.filter((s) => s.listing_id), "None yet. Press Save on a project.")}
      {group("Operators", saved.filter((s) => s.operator_id), "None yet. Save an operator to hear when they publish a project.")}
      <section id="shortlists">
        <h2 className="font-display text-xl text-ink-900">Shortlists</h2>
        <div className="mt-3 grid gap-4 md:grid-cols-2 [&>*]:min-w-0">
          {(lists ?? []).map((l) => {
            const on = saved.filter((s) => listsOf(s.id).has(l.id));
            const comparable = on.filter((s) => s.listing_id && project.has(s.listing_id));
            return (
              <Card key={l.id}>
                <SectionTitle>{l.name}</SectionTitle>
                {on.length ? (
                  <form action={compareAction} aria-label={`Compare from ${l.name}`}>
                    <ul className="grid gap-2 text-sm">
                      {on.map((s) => {
                        const x = seen(s);
                        return (
                          <li key={s.id} className="flex items-start gap-2">
                            {comparable.length > 1 && s.listing_id && x && <input type="checkbox" name="ids" value={s.listing_id} defaultChecked={comparable.indexOf(s) < COMPARE_MAX} aria-label={`Compare ${x.name}`} className="mt-0.5 h-4 w-4 accent-ink-900" />}
                            {x ? (
                              <Link href={x.href} className="min-w-0 break-words underline underline-offset-4">
                                {x.name}
                              </Link>
                            ) : (
                              <span className="text-ink-600">No longer available to you</span>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                    {comparable.length > 1 && (
                      <>
                        <Button type="submit" variant="secondary" size="sm" className="mt-4">
                          Compare ticked
                        </Button>
                        <p className="mt-2 text-xs text-ink-500">{`Up to ${COMPARE_MAX} at once.`}</p>
                      </>
                    )}
                  </form>
                ) : (
                  <p className="text-sm text-ink-700">Empty. Open “Note and shortlists” on something above.</p>
                )}
                <ActionForm action={deleteShortlistAction} label={`Delete ${l.name}`} className="mt-3" keepValues>
                  <input type="hidden" name="shortlistId" value={l.id} />
                  <div>
                    <Button type="submit" variant="ghost" size="sm">
                      Delete list<span className="sr-only">: {l.name}</span>
                    </Button>
                  </div>
                </ActionForm>
              </Card>
            );
          })}
          <Card>
            <ActionForm action={createShortlistAction} label="New shortlist">
              <Field label="New shortlist" name="name" hint="For example, “Autumn” or “Ask my solicitor”." />
              <div>
                <Button type="submit" variant="secondary">
                  Make shortlist
                </Button>
              </div>
            </ActionForm>
          </Card>
        </div>
      </section>
      <section id="searches">
        <h2 className="font-display text-xl text-ink-900">Searches</h2>
        {searches?.length ? (
          <Card flush className="mt-3">
            <ul className="divide-y divide-line" aria-label="Searches">
              {searches.map((s) => {
                const filters = storedFilters(s.filters);
                return (
                  <li key={s.id} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                    <div className="min-w-0">
                      <Link href={searchHref({ filters })} className="break-words font-semibold text-ink-900 underline-offset-4 hover:underline">
                        {s.name}
                      </Link>
                      <p className="mt-0.5 text-sm text-ink-600">{`${describeSearch(filters)}. ${s.alert ? "We tell you when a new project fits." : "Alerts are off."}`}</p>
                    </div>
                    <ActionForm action={changeSearchAction} label={`Change ${s.name}`} className="shrink-0" keepValues>
                      <input type="hidden" name="searchId" value={s.id} />
                      <div className="flex gap-2">
                        <Button type="submit" name="do" value={s.alert ? "alert_off" : "alert_on"} variant="secondary" size="sm">
                          {s.alert ? "Stop alerts" : "Start alerts"}
                          <span className="sr-only">: {s.name}</span>
                        </Button>
                        <Button type="submit" name="do" value="delete" variant="ghost" size="sm">
                          Delete<span className="sr-only">: {s.name}</span>
                        </Button>
                      </div>
                    </ActionForm>
                  </li>
                );
              })}
            </ul>
          </Card>
        ) : (
          <p className="mt-2 text-sm text-ink-700">
            None yet. Set filters on{" "}
            <Link href="/app/discover" className="underline underline-offset-4">
              Projects
            </Link>{" "}
            and press “Save this search”.
          </p>
        )}
      </section>
      {recent.length > 0 && (
        <section>
          <h2 className="font-display text-xl text-ink-900">Opened recently</h2>
          <ul className="mt-3 grid gap-1.5 text-sm" aria-label="Opened recently">
            {recent.map((l) => (
              <li key={l.id}>
                <Link href={`/app/discover/${l.id}`} className="underline underline-offset-4">
                  {l.title}
                </Link>
                <span className="text-ink-600">{`, ${l.town}`}</span>
              </li>
            ))}
          </ul>
          <ActionForm action={clearHistoryAction} label="Clear what I opened" className="mt-3" keepValues>
            <div>
              <Button type="submit" variant="ghost" size="sm">
                Clear this list
              </Button>
            </div>
          </ActionForm>
        </section>
      )}
      <p className="text-sm text-ink-600">
        Only you can see this page. Operators are never told that you saved or opened something. If an operator closes their account, what you saved about them goes too. Your capital is at risk with any loan.{" "}
        <Link href="/app/account/emails" className="underline underline-offset-4">
          Choose how alerts reach you
        </Link>
        .
      </p>
    </div>
  );
}

export default function SavedPage() {
  return (
    <>
      <PageHeader title="Saved" sub="Projects, operators and searches you want to come back to." actions={<Link href="/app/discover" className={buttonClass("secondary")}>Find projects</Link>} />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
