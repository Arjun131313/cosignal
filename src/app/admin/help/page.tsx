import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import type { HelpQueueRow } from "@/lib/database.types";
import { formatDateTime } from "@/lib/format";
import { requireMember } from "@/lib/session";
import { ActionForm } from "@/components/action-form";
import { Button, Card, Notice, PageHeader, PageSkeleton } from "@/components/ui";
import { answerHelpAction, assignHelpAction } from "./actions";

export const metadata: Metadata = { title: "Questions and complaints" };

const ABOUT = { loan: "Loan record", account: "Account", security: "Something they do not recognise", correction: "Correction to their data", membership: "Membership", complaint: "Complaint" } as const;

function Heading({ r }: { r: HelpQueueRow }) {
  return (
    <>
      <p className="font-semibold">
        {ABOUT[r.kind]}
        {r.deal_id && (
          <>
            {": "}
            <Link href={`/admin/loans/${r.deal_id}`} className="underline underline-offset-4">
              {r.deal_title}
            </Link>
          </>
        )}
      </p>
      <p className="text-sm text-ink-500">
        {r.ref}
        {r.priority === "high" && ", high priority"}. From{" "}
        {r.member_id ? (
          <Link href={`/admin/members/${r.member_id}`} className="underline underline-offset-4">
            {r.member_name || "No name"}
          </Link>
        ) : (
          "a former member"
        )}
        , {formatDateTime(r.created_at)}
      </p>
      <p className="mt-3 whitespace-pre-line break-words text-sm">{r.body}</p>
    </>
  );
}

async function Content() {
  const { supabase } = await requireMember("/admin/help");
  const [{ data, error }, { data: staff }] = await Promise.all([supabase.rpc("help_queue"), supabase.rpc("staff_names")]);
  if (error) return <Notice kind="warn">The questions could not be loaded.</Notice>;
  const open = data.filter((r) => !r.answered_at);
  const done = data.filter((r) => r.answered_at);
  return (
    <div className="grid gap-5">
      <Notice>The member reads your answer. Explain what the record shows; do not take a side on a loan, and do not mention what the other side has told us.</Notice>
      <h2 className="font-semibold">To answer ({open.length})</h2>
      {open.map((r) => (
        <Card key={r.id}>
          <Heading r={r} />
          <ActionForm action={assignHelpAction} label={`Who deals with ${r.ref}`} className="mt-4 flex flex-wrap items-end gap-3" keepValues>
            <input type="hidden" name="id" value={r.id} />
            <label className="grid gap-1.5 text-sm font-semibold">
              Who will answer
              <select name="assignedTo" defaultValue={r.assigned_to ?? ""} className="control">
                <option value="">Nobody yet</option>
                {staff?.map((s) => (
                  <option key={s.user_id} value={s.user_id}>
                    {s.full_name}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1.5 text-sm font-semibold">
              Priority
              <select name="priority" defaultValue={r.priority} className="control">
                <option value="normal">Normal</option>
                <option value="high">High</option>
              </select>
            </label>
            <Button type="submit" size="sm" variant="secondary">
              Save
            </Button>
          </ActionForm>
          {r.member_id ? (
            <ActionForm action={answerHelpAction} label={`Answer ${r.member_name || "this member"}, ${r.ref}`} className="mt-4">
              <input type="hidden" name="id" value={r.id} />
              <label htmlFor={`a-${r.id}`} className="text-sm font-semibold">
                Your answer
              </label>
              <textarea id={`a-${r.id}`} name="answer" required minLength={5} maxLength={2000} rows={3} className="control" />
              <div>
                <Button type="submit" size="sm">
                  Send answer
                </Button>
              </div>
            </ActionForm>
          ) : (
            <p className="mt-3 text-sm text-ink-500">Their account is closed, so they cannot read an answer here.</p>
          )}
        </Card>
      ))}
      <h2 className="font-semibold">Answered ({done.length})</h2>
      {done.map((r) => (
        <Card key={r.id} className="text-sm">
          <Heading r={r} />
          <p className="mt-3 whitespace-pre-line break-words border-l-2 border-line pl-3">{r.answer}</p>
        </Card>
      ))}
    </div>
  );
}

export default function StaffHelpPage() {
  return (
    <>
      <PageHeader title="Questions and complaints" />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
