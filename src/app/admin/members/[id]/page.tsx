import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { formatDate, formatDateTime } from "@/lib/format";
import { isUuid } from "@/lib/ids";
import { PARTY_LABELS } from "@/lib/milestones";
import { ROLE_LABELS } from "@/lib/roles";
import { requireMember } from "@/lib/session";
import { ActionForm } from "@/components/action-form";
import { Button, Card, Field, Notice, PageHeader, PageSkeleton, SectionTitle } from "@/components/ui";
import { liftSuspensionAction, resetTwoStepAction, suspendAction, unlinkCompanyAction } from "../actions";

export const metadata: Metadata = { title: "Member (staff)" };

async function Content({ params }: { params: PageProps<"/admin/members/[id]">["params"] }) {
  const { id } = await params;
  const { supabase, ctx } = await requireMember(`/admin/members/${encodeURIComponent(id)}`);
  if (!isUuid(id)) notFound();
  const { data: m, error } = await supabase.rpc("staff_member", { p_user: id });
  if (error?.code === "P0002") notFound();
  if (error || !m) return <Notice kind="warn">This member could not be loaded.</Notice>;
  const suspended = m.suspensions.find((s) => !s.lifted_at);
  const admin = ctx.staffRoles.includes("admin");
  const facts: [string, string][] = [
    ["Email", m.email],
    ["Role", m.roles.map((r) => ROLE_LABELS[r].label).join(", ") || "None yet"],
    ["Where", [m.town, m.country].filter(Boolean).join(", ") || "Not given"],
    ["Joined", formatDate(m.joined_at)],
    ["Two-step sign-in", m.two_step ? "On" : "Off"],
    ["Company", m.companies.map((c) => `${c.name} (${c.number}), ${c.status ?? "status unknown"}, ${c.proven_at ? `letter code entered ${formatDate(c.proven_at)}` : "link not proven"}`).join("; ") || "None linked"],
  ];
  return (
    <>
      <PageHeader title={m.name || "No name"} sub={m.closed ? "Account closed" : suspended ? `Suspended since ${formatDateTime(suspended.suspended_at)}` : "Account open"} />
      <div className="grid gap-5">
        <Notice>Opening this page has been logged. Use what is here only to help this member or to look into a report.</Notice>
        <Card>
          <dl className="divide-y divide-line text-sm">
            {facts.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-6 py-2">
                <dt className="text-ink-500">{k}</dt>
                <dd className="min-w-0 break-words text-right">{v}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <Card>
          <SectionTitle>Loan records</SectionTitle>
          {m.loans.length ? (
            <ul className="grid gap-2 text-sm">
              {m.loans.map((l) => (
                <li key={l.id}>
                  <Link href={`/admin/loans/${l.id}`} prefetch={false} className="underline underline-offset-4">
                    {l.title}
                  </Link>
                  , as {PARTY_LABELS[l.side].toLowerCase()}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-500">None joined by both sides.</p>
          )}
        </Card>
        {!m.closed && !admin && <Notice>Only an administrator can suspend an account or reset two-step sign-in.</Notice>}
        {!m.closed && admin && (
          <>
            <Card>
              <SectionTitle>{suspended ? "Open the account again" : "Suspend this account"}</SectionTitle>
              <p className="mb-3 text-sm text-ink-700">
                {suspended
                  ? "They can use everything again, and are told in their notifications."
                  : "They can open nothing until you lift it. Other members stop seeing their profile, listings and track record links. Loan records stay for the other side, who is not told."}
              </p>
              {suspended ? (
                <ActionForm key="lift" action={liftSuspensionAction} label="Lift the suspension" className="max-w-xl">
                  <input type="hidden" name="id" value={id} />
                  <Field label="Why are you lifting it?" name="reason" hint="Kept on record. The member does not see it." />
                  <div>
                    <Button type="submit">Lift the suspension</Button>
                  </div>
                </ActionForm>
              ) : (
                <ActionForm key="suspend" action={suspendAction} label="Suspend this account" className="max-w-xl">
                  <input type="hidden" name="id" value={id} />
                  <Field label="Why are you suspending it?" name="reason" hint="Kept on record. The member does not see it." />
                  <div>
                    <Button type="submit" variant="danger">
                      Suspend
                    </Button>
                  </div>
                </ActionForm>
              )}
            </Card>
            {[...m.companies, ...m.old_companies].length > 0 && (
              <Card>
                <SectionTitle>Remove a company</SectionTitle>
                <p className="mb-3 text-sm text-ink-700">For a company linked by the wrong person. It frees the company for someone else and takes it off this member&apos;s profile, including any insolvency history. They are told.</p>
                <ActionForm action={unlinkCompanyAction} label="Remove a company" className="max-w-xl">
                  <input type="hidden" name="id" value={id} />
                  <div className="grid gap-1.5 text-sm font-semibold">
                    <label htmlFor="unlink-number">Company</label>
                    <select id="unlink-number" name="number" className="h-10 rounded-md border border-ink-200 bg-white px-3 font-normal">
                      {[...m.companies, ...m.old_companies.filter((o) => !m.companies.some((c) => c.number === o.number))].map((c) => (
                        <option key={c.number} value={c.number}>
                          {c.name ?? "Name not kept"} ({c.number}){"unlinked_at" in c ? ", unlinked by the member" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid gap-1.5 text-sm font-semibold">
                    <label htmlFor="unlink-reason">Why are you removing it?</label>
                    <input id="unlink-reason" name="reason" className="rounded-lg border border-ink-200 bg-white px-3 py-2 font-normal" />
                  </div>
                  <div>
                    <Button type="submit" variant="danger">
                      Remove company
                    </Button>
                  </div>
                </ActionForm>
              </Card>
            )}
            {m.two_step && (
              <Card>
                <SectionTitle>Reset two-step sign-in</SectionTitle>
                <p className="mb-3 text-sm text-ink-700">For someone who has lost their phone and has no backup codes. Check who they are first: anyone with their password can set up a new phone afterwards.</p>
                <ActionForm action={resetTwoStepAction} label="Reset two-step sign-in" className="max-w-xl">
                  <input type="hidden" name="id" value={id} />
                  <div className="grid gap-1.5 text-sm font-semibold">
                    <label htmlFor="reset-reason">How did you check who they are?</label>
                    <input id="reset-reason" name="reason" className="rounded-lg border border-ink-200 bg-white px-3 py-2 font-normal" />
                  </div>
                  <div>
                    <Button type="submit" variant="danger">
                      Reset two-step sign-in
                    </Button>
                  </div>
                </ActionForm>
              </Card>
            )}
          </>
        )}
        {m.suspensions.length > 0 && (
          <Card>
            <SectionTitle>Suspensions</SectionTitle>
            <ul className="grid gap-3 text-sm">
              {m.suspensions.map((s) => (
                <li key={s.suspended_at}>
                  <p>
                    {formatDateTime(s.suspended_at)}: {s.reason}
                  </p>
                  {s.lifted_at && (
                    <p className="text-ink-700">
                      Lifted {formatDateTime(s.lifted_at)}: {s.lift_reason}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </>
  );
}

export default function StaffMemberPage(props: PageProps<"/admin/members/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content params={props.params} />
    </Suspense>
  );
}
