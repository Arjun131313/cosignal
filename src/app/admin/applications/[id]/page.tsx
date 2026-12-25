import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { ApplicationCase } from "@/lib/database.types";
import { formatDate, humaniseStatus } from "@/lib/format";
import { isUuid } from "@/lib/ids";
import { CAPITAL_BANDS, INVESTOR_CATEGORIES } from "@/lib/onboarding";
import { requireMember } from "@/lib/session";
import { CHECKS, METHODS } from "@/lib/verification";
import { ActionForm } from "@/components/action-form";
import { ApplicationHistory, CheckList, StatusPill } from "@/components/check-list";
import { Button, Card, Notice, PageHeader, PageSkeleton, SectionTitle, Select } from "@/components/ui";
import { decideAction, recordCheckAction } from "../actions";

export const metadata: Metadata = { title: "Application" };

const labelOf = (list: readonly { key: string; label: string }[], key: string | null) => list.find((x) => x.key === key)?.label ?? "Not given";

function facts(c: ApplicationCase): [string, string][] {
  const d = c.details;
  const rows: [string, string][] = [
    ["Name on the account", c.profile_name || "None"],
    ["Email", c.email ?? "None"],
    ["Joined", formatDate(c.joined_at)],
  ];
  if (d) {
    rows.push(["Legal name", d.legal_name], ["Phone", d.phone], ["Lives in", d.residence], ["Address", d.address]);
    if (c.role === "investor") rows.push(["Lends", d.lends_as === "company" ? `Through company ${d.company_number}` : "Their own money"]);
  }
  if (c.role === "investor") rows.push(["Says they might lend", labelOf(CAPITAL_BANDS, c.declared_range)], ["Investor category, in their words", labelOf(INVESTOR_CATEGORIES, c.category)]);
  if (c.business) rows.push(["Business", `${c.business.trading_name || "No trading name"}, ${humaniseStatus(c.business.business_type).toLowerCase()}`]);
  for (const k of c.companies ?? [])
    rows.push([`Company ${k.number}`, `${k.name}. ${humaniseStatus(k.status)}. Insolvency history: ${k.insolvency ? "recorded" : "none recorded"}. Accounts ${k.overdue ? "overdue" : "not overdue"}. Name ${k.director_match ? "matches" : "does not match"} a current director. ${k.proven_at ? `Letter code used ${formatDate(k.proven_at)}.` : "No letter code used."}`]);
  if (c.role === "operator") rows.push(["Past projects added", String(c.past_projects ?? 0)], ["Loan records", String(c.loans ?? 0)]);
  return rows;
}

function Decide({ id, action, label, hint, button, danger }: { id: string; action: string; label: string; hint: string; button: string; danger?: boolean }) {
  return (
    <details className="fold border-t border-line pt-3">
      <summary>{button}</summary>
      <ActionForm action={decideAction} label={button} className="mt-3">
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="action" value={action} />
        <label htmlFor={`d-${action}`} className="text-sm font-semibold">
          {label}
        </label>
        <textarea id={`d-${action}`} name="body" required minLength={10} maxLength={1000} rows={3} className="control" aria-describedby={`d-${action}-hint`} />
        <p id={`d-${action}-hint`} className="text-sm text-ink-600">
          {hint}
        </p>
        <div>
          <Button type="submit" size="sm" variant={danger ? "danger" : "primary"}>
            {button}
          </Button>
        </div>
      </ActionForm>
    </details>
  );
}

function Quick({ id, action, children }: { id: string; action: string; children: string }) {
  return (
    <ActionForm action={decideAction} label={children}>
      <input type="hidden" name="id" value={id} />
      <Button type="submit" name="action" value={action} size="sm" variant="secondary">
        {children}
      </Button>
    </ActionForm>
  );
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, ctx } = await requireMember(`/admin/applications/${encodeURIComponent(id)}`);
  if (!isUuid(id)) notFound();
  const { data: c, error } = await supabase.rpc("application_case", { p_id: id });
  if (error?.code === "P0002") notFound();
  if (error || !c) return <Notice kind="warn">This application could not be loaded.</Notice>;
  const checks = c.checks.filter((k) => !k.automatic);
  const allPassed = c.checks.every((k) => k.state === "passed");
  const open = !["withdrawn", "unsuccessful", "approved", "restricted"].includes(c.state);
  const firstDecider = c.decided_by_me && c.state !== "approved";
  const mine = c.assigned_to === ctx.userId;
  return (
    <>
      <PageHeader title={c.details?.legal_name ?? c.profile_name ?? "Application"} sub={`${c.role === "investor" ? "Investor" : "Operator"} application ${c.ref}, sent ${formatDate(c.submitted_at)}`} actions={<StatusPill status={c.status} />} />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className="grid gap-5">
          {c.sandbox && <Notice title="Test login">This person is made up. Checks can be recorded as a test.</Notice>}
          <Card>
            <SectionTitle>Who they say they are</SectionTitle>
            <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[12rem_minmax(0,1fr)]">
              {facts(c).map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="text-ink-600 max-sm:-mb-2.5">{k}</dt>
                  <dd className="whitespace-pre-line break-words font-medium text-ink-900">{v}</dd>
                </div>
              ))}
            </dl>
          </Card>
          <Card>
            <SectionTitle>The checks</SectionTitle>
            <CheckList checks={c.checks} label="Checks" />
          </Card>
          <Card>
            <SectionTitle>Record a check</SectionTitle>
            <Notice>Look at evidence on a video call and keep no copy: no screenshots, files, account numbers or balances. The member reads what you write here.</Notice>
            <ActionForm action={recordCheckAction} label="Record a check" className="mt-4 gap-4">
              <input type="hidden" name="id" value={c.id} />
              <div className="grid gap-4 sm:grid-cols-3">
                <Select label="Check" name="kind" value="" placeholder="Choose one" options={checks.map((k) => ({ key: k.kind, label: CHECKS[k.kind].label }))} />
                <Select label="How" name="method" value="" placeholder="Choose one" options={(["video_call", "phone_call", "public_register", ...(c.sandbox ? (["test"] as const) : [])] as const).map((m) => ({ key: m, label: METHODS[m].replace(/^(on|from|as) /, "").replace(/^./, (x) => x.toUpperCase()) }))} />
                <Select label="Result" name="outcome" value="" placeholder="Choose one" options={[{ key: "passed", label: "Passed" }, { key: "not_passed", label: "Not passed" }]} />
              </div>
              <label htmlFor="scope" className="text-sm font-semibold">
                What you looked at
              </label>
              <textarea id="scope" name="scope" required minLength={10} maxLength={500} rows={3} className="control" />
              <div>
                <Button type="submit">Record check</Button>
              </div>
            </ActionForm>
          </Card>
          <Card>
            <SectionTitle>History</SectionTitle>
            <ApplicationHistory events={c.history} forStaff />
          </Card>
        </div>
        <Card className="grid gap-3">
          <SectionTitle>What to do</SectionTitle>
          <p className="text-sm text-ink-700">{c.assigned_to ? (mine ? "You are working on this." : `${c.assigned_name || "A colleague"} is working on this.`) : "Nobody has taken this."}</p>
          <div className="flex flex-wrap gap-2">
            <Quick id={c.id} action={mine ? "release" : "take"}>
              {mine ? "Hand it back" : "Take this"}
            </Quick>
            <Quick id={c.id} action="priority">
              {c.priority === "high" ? "Remove priority" : "Mark as priority"}
            </Quick>
          </div>
          {open && firstDecider && <Notice kind="gated">You made the last decision, so someone else has to hear this appeal.</Notice>}
          {open && !firstDecider && (
            <>
              <Decide id={c.id} action="ask" button="Ask the member" label="What do you need?" hint="The member reads this. Ask for a call, never for a document or bank details." />
              {!allPassed && <p className="border-t border-line pt-3 text-sm text-ink-600">Every check has to be passed before anyone can recommend or approve.</p>}
              {allPassed && c.needs_second && c.state !== "recommended" && <Decide id={c.id} action="recommend" button="Recommend approval" label="Why?" hint="Staff only. A different member of staff then approves." />}
              {allPassed && (!c.needs_second || c.state === "recommended") && !c.recommended_by_me && <Decide id={c.id} action="approve" button="Approve" label="Why?" hint="Staff only. The member is told they are approved." />}
              {c.state === "recommended" && c.recommended_by_me && c.needs_second && <Notice>You recommended this, so a different member of staff has to approve it.</Notice>}
              <Decide id={c.id} action="refuse" danger button="Turn down" label="Reason" hint="The member reads this and can appeal once. Give the facts, not a judgement of the person." />
            </>
          )}
          {c.state === "approved" && <Decide id={c.id} action="restrict" danger button="Restrict" label="Reason" hint="Stops them discovering new people straight away. The member reads this and can appeal once." />}
          <Decide id={c.id} action="note" button="Add a staff note" label="Note" hint="Staff only. Keep to what is needed for the decision." />
          <Link href={`/admin/members/${c.user_id}`} className="border-t border-line pt-3 text-sm underline underline-offset-4">
            Member page
          </Link>
        </Card>
      </div>
    </>
  );
}

export default function ApplicationPage({ params }: PageProps<"/admin/applications/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content params={params} />
    </Suspense>
  );
}
