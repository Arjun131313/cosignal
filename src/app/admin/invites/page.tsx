import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { siteUrl } from "@/lib/env";
import { formatDate, formatDateTime } from "@/lib/format";
import { inviteStatus } from "@/lib/invites";
import { ROLE_LABELS } from "@/lib/roles";
import { requireMember } from "@/lib/session";
import { Button, Card, Notice, PageHeader, PageSkeleton } from "@/components/ui";
import { withdrawInviteAction } from "./actions";
import { InviteForm } from "./form";
import { RequestAnswer } from "./request";

export const metadata: Metadata = { title: "Invitations" };

async function Content({ searchParams }: { searchParams: PageProps<"/admin/invites">["searchParams"] }) {
  const { supabase } = await requireMember("/admin/invites");
  const sp = await searchParams;
  const { data, error } = await supabase
    .from("beta_invites")
    .select("id, label, side, created_at, expires_at, used_at, used_by, revoked_at, invited_by")
    .order("created_at", { ascending: false });
  const { data: requests, error: requestsError } = await supabase.from("invitation_requests").select("*").order("created_at").limit(200);
  const inviters = [...new Set((data ?? []).flatMap((i) => i.invited_by ?? []))];
  const { data: names } = inviters.length ? await supabase.from("profiles").select("id, full_name").in("id", inviters) : { data: [] };
  const nameOf = new Map((names ?? []).map((n) => [n.id, n.full_name]));
  const now = new Date().toISOString();
  return (
    <div className="grid gap-5">
      {sp.error && <Notice kind="warn">Not withdrawn. The code may already have been used.</Notice>}
      {requests?.length ? (
        <section aria-labelledby="h-asked" className="grid gap-3">
          <h2 id="h-asked" className="font-semibold">
            Asking for an invitation ({requests.filter((r) => !r.invited_at).length})
          </h2>
          <p className="text-sm text-ink-600">Oldest first. Nobody has confirmed these addresses, so the person may not be who they say. Send the code from your work email.</p>
          {requests.map((r) => (
            <Card key={r.id}>
              <RequestAnswer id={r.id} email={r.email} about={r.about} detail={`${ROLE_LABELS[r.side].label}, asked ${formatDateTime(r.created_at)}`} site={siteUrl("")} invited={r.invited_at ? formatDate(r.invited_at) : null} />
            </Card>
          ))}
        </section>
      ) : null}
      {requestsError && <Notice kind="warn">Requests for an invitation could not be loaded.</Notice>}
      <Card>
        <InviteForm />
      </Card>
      {error && <Notice kind="warn">Invitations could not be loaded.</Notice>}
      {data?.length ? (
        <Card>
          <ul className="divide-y divide-line text-sm" aria-label="Invitations">
            {data.map((i) => {
              const status = inviteStatus(i, now);
              return (
                <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
                  <span>
                    <span className="font-semibold">{i.label}</span>, {ROLE_LABELS[i.side].label.toLowerCase()}
                    {i.invited_by && <span>, sent by {nameOf.get(i.invited_by) || "an operator"}</span>}
                    <span className="block text-ink-500">
                      {status === "waiting" && `Waiting. Expires ${formatDate(i.expires_at)}.`}
                      {status === "used" && `Joined ${formatDate(i.used_at)}.`}
                      {status === "withdrawn" && `Withdrawn ${formatDate(i.revoked_at)}.`}
                      {status === "expired" && `Expired ${formatDate(i.expires_at)} without being used.`}
                    </span>
                  </span>
                  {status === "waiting" && (
                    <form action={withdrawInviteAction}>
                      <input type="hidden" name="inviteId" value={i.id} />
                      <Button type="submit" variant="ghost" size="sm">
                        Withdraw<span className="sr-only"> {i.label}</span>
                      </Button>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      ) : null}
      <Link href="/admin" className="text-sm underline">
        Back to the staff console
      </Link>
    </div>
  );
}

export default function InvitesPage({ searchParams }: PageProps<"/admin/invites">) {
  return (
    <>
      <PageHeader title="Invitations" sub="Accounts can only be created with a one-time code. An operator's loan invitation also opens an account for that one investor, and those are listed here too." />
      <Suspense fallback={<PageSkeleton />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}
