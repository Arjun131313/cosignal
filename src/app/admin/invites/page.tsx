import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { siteUrl } from "@/lib/env";
import { formatDate, formatDateTime } from "@/lib/format";
import { APPLICANT_STATES, applicantState, filterApplicants, inviteStatus, sharedNames } from "@/lib/invites";
import { ROLE_LABELS } from "@/lib/roles";
import { requireMember } from "@/lib/session";
import { ActionForm } from "@/components/action-form";
import { Button, Card, Notice, PageHeader, PageSkeleton, SectionTitle } from "@/components/ui";
import { updateRequestAction, withdrawInviteAction } from "./actions";
import { InviteForm } from "./form";
import { ReplaceInvite } from "./replace";
import { RequestAnswer } from "./request";

export const metadata: Metadata = { title: "Applications for early access" };

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

function Choose({ label, name, value, options }: { label: string; name: string; value?: string; options: readonly (readonly [string, string])[] }) {
  return (
    <label className="grid gap-1.5 text-sm font-semibold">
      {label}
      <select name={name} defaultValue={value ?? ""} className="control">
        <option value="">Any</option>
        {options.map(([v, words]) => (
          <option key={v} value={v}>
            {words}
          </option>
        ))}
      </select>
    </label>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/admin/invites">["searchParams"] }) {
  const { supabase } = await requireMember("/admin/invites");
  const sp = await searchParams;
  const [{ data, error }, { data: requests, error: requestsError }, { data: staff }, { data: emails }] = await Promise.all([
    supabase.from("beta_invites").select("id, label, side, created_at, expires_at, used_at, used_by, revoked_at, invited_by, from_loan, email, replaced_by").order("created_at", { ascending: false }),
    supabase
      .from("invitation_requests")
      .select("id, email, side, about, created_at, invited_at, reference, name, confirmed_at, times_asked, assigned_to, staff_note, invite_id")
      .order("created_at")
      .limit(500),
    supabase.rpc("staff_names"),
    supabase.rpc("emails_on"),
  ]);
  const inviters = [...new Set((data ?? []).flatMap((i) => i.invited_by ?? []))];
  const { data: names } = inviters.length ? await supabase.from("profiles").select("id, full_name").in("id", inviters) : { data: [] };
  const nameOf = new Map((names ?? []).map((n) => [n.id, n.full_name]));
  const now = new Date().toISOString();
  const filter = { state: one(sp.state), side: one(sp.side), who: one(sp.who), q: one(sp.q) };
  const shown = filterApplicants(requests ?? [], filter);
  const twice = sharedNames(requests ?? []);
  const states = Object.groupBy(requests ?? [], applicantState);
  return (
    <div className="grid gap-5">
      {sp.error && <Notice kind="warn">Not withdrawn. The code may already have been used.</Notice>}
      <section aria-labelledby="h-asked" className="grid gap-4">
        <h2 id="h-asked" className="text-lg font-semibold">
          Applications ({requests?.length ?? 0})
        </h2>
        {requestsError && <Notice kind="warn">Applications could not be loaded.</Notice>}
        {requests?.length ? (
          <>
            <p className="text-sm text-ink-600">
              {APPLICANT_STATES.map(([key, words]) => `${words}: ${states[key]?.length ?? 0}`).join(". ")}. An address nobody confirms is deleted after 7 days. Someone who withdraws or joins disappears from here.
            </p>
            <Card>
              <form className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5" aria-label="Filter applications" action="/admin/invites">
                <Choose label="Where it is" name="state" value={filter.state} options={APPLICANT_STATES} />
                <Choose label="Applying as" name="side" value={filter.side} options={[["investor", "Investor"], ["operator", "Operator"]]} />
                <Choose label="Looked after by" name="who" value={filter.who} options={[["nobody", "Nobody"], ...(staff ?? []).map((s) => [s.user_id, s.full_name] as const)]} />
                <label className="grid gap-1.5 text-sm font-semibold">
                  Email, name or reference
                  <input name="q" type="search" defaultValue={filter.q} className="control" />
                </label>
                <div className="flex items-end gap-3">
                  <Button type="submit" variant="secondary">
                    Filter
                  </Button>
                  {Object.values(filter).some(Boolean) && (
                    <Link href="/admin/invites" className="py-2 text-sm underline">
                      Clear
                    </Link>
                  )}
                </div>
              </form>
            </Card>
            {!shown.length && <p className="text-ink-600">None match.</p>}
            {shown.map((r) => (
              <Card key={r.id}>
                <RequestAnswer
                  id={r.id}
                  email={r.email}
                  name={r.name}
                  about={r.about}
                  detail={`${r.reference}. ${ROLE_LABELS[r.side].label}, applied ${formatDateTime(r.created_at)}${r.times_asked > 1 ? `, asked ${r.times_asked} times` : ""}`}
                  shared={twice.has(r.name.trim().toLowerCase())}
                  site={siteUrl("")}
                  state={applicantState(r)}
                  invited={r.invited_at ? formatDate(r.invited_at) : null}
                  emails={emails === true}
                />
                <details className="fold mt-4 text-sm">
                  <summary>
                    {r.assigned_to ? `Looked after by ${staff?.find((s) => s.user_id === r.assigned_to)?.full_name ?? "staff"}` : "Nobody is looking after this"}
                    {r.staff_note && ", with a note"}
                  </summary>
                  <ActionForm action={updateRequestAction} label={`Notes on ${r.reference}`} className="mt-3 max-w-xl" keepValues>
                    <input type="hidden" name="requestId" value={r.id} />
                    <label className="grid gap-1.5 font-semibold">
                      Looked after by
                      <select name="assignedTo" defaultValue={r.assigned_to ?? ""} className="control">
                        <option value="">Nobody</option>
                        {staff?.map((s) => (
                          <option key={s.user_id} value={s.user_id}>
                            {s.full_name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="grid gap-1.5 font-semibold">
                      Notes (staff only)
                      <textarea name="note" rows={3} maxLength={1000} defaultValue={r.staff_note} className="control" />
                    </label>
                    <div>
                      <Button type="submit" size="sm" variant="secondary">
                        Save
                      </Button>
                    </div>
                  </ActionForm>
                </details>
              </Card>
            ))}
          </>
        ) : (
          !requestsError && <p className="text-ink-600">Nobody is waiting.</p>
        )}
      </section>
      <Card>
        <SectionTitle>Invite somebody</SectionTitle>
        <InviteForm emails={emails === true} />
      </Card>
      {error && <Notice kind="warn">Invitations could not be loaded.</Notice>}
      {data?.length ? (
        <Card>
          <SectionTitle>Invitations</SectionTitle>
          <ul className="divide-y divide-line text-sm" aria-label="Invitations">
            {data.map((i) => {
              const status = inviteStatus(i, now);
              return (
                <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
                  <span>
                    <span className="font-semibold">{i.label}</span>, {ROLE_LABELS[i.side].label.toLowerCase()}
                    {i.email && <span className="break-all">, for {i.email}</span>}
                    {i.invited_by && <span>, sent by {nameOf.get(i.invited_by) || "an operator"}</span>}
                    <span className="block text-ink-500">
                      {status === "waiting" && `Waiting. Expires ${formatDate(i.expires_at)}.`}
                      {status === "used" && `Joined ${formatDate(i.used_at)}.`}
                      {status === "withdrawn" && `Withdrawn ${formatDate(i.revoked_at)}.`}
                      {status === "replaced" && `Replaced by a newer one ${formatDate(i.revoked_at)}.`}
                      {status === "expired" && `Expired ${formatDate(i.expires_at)} without being used.`}
                    </span>
                  </span>
                  {(status === "waiting" || status === "expired") && !i.from_loan && (
                    <span className="flex flex-wrap gap-2">
                      <ReplaceInvite id={i.id} label={i.label} />
                      {status === "waiting" && (
                        <form action={withdrawInviteAction}>
                          <input type="hidden" name="inviteId" value={i.id} />
                          <Button type="submit" variant="ghost" size="sm">
                            Withdraw<span className="sr-only"> {i.label}</span>
                          </Button>
                        </form>
                      )}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      ) : null}
    </div>
  );
}

export default function InvitesPage({ searchParams }: PageProps<"/admin/invites">) {
  return (
    <>
      <PageHeader title="Early access" sub="People waiting to join, and the invitations we have sent. An operator's loan invitation also opens an account for that one investor, and those are listed here too." />
      <Suspense fallback={<PageSkeleton />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}
