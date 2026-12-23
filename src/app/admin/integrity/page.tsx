import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { formatDateTime } from "@/lib/format";
import { FLAG_LABELS } from "@/lib/integrity";
import { requireMember } from "@/lib/session";
import { Button, Card, Notice, PageHeader, PageSkeleton, cx } from "@/components/ui";
import { decidePastLoansAction, reviewFlagAction } from "./actions";

export const metadata: Metadata = { title: "Track record reviews" };

const ERRORS: Record<string, string> = {
  input: "Choose clear or keep, and give a reason of 5 to 1,000 characters. It is kept permanently.",
  failed: "The decision was not saved. Check you are still signed in with two-step sign-in and try again.",
};
const MESSAGES: Record<string, string> = { cleared: "Cleared. The decision and your reason are kept permanently.", upheld: "Kept as self-reported. The decision and your reason are kept permanently." };

async function Content({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { supabase } = await requireMember("/admin/integrity");
  const sp = await searchParams;
  const done = typeof sp.done === "string" ? MESSAGES[sp.done] : undefined;
  const error = typeof sp.error === "string" ? ERRORS[sp.error] : undefined;
  const { data, error: loadError } = await supabase.rpc("integrity_queue");
  const { data: links } = await supabase.rpc("past_loan_links");
  const rows = data ?? [];
  const open = rows.filter((r) => r.outcome === null);
  const reviewed = rows.filter((r) => r.outcome !== null);

  return (
    <div className="grid gap-5">
      <Notice>
        A flag is a prompt to look, never a finding. While a flag is open or kept, the loan counts as self-reported on the operator&apos;s track record and cannot count as repaid on time. Both sides only see that the loan is under review or has been reviewed, never which check picked it. Flags and decisions can never be edited or deleted.
      </Notice>
      {done && <Notice>{done}</Notice>}
      {error && <Notice kind="warn">{error}</Notice>}
      {loadError && <Notice kind="warn">The review list could not be loaded. Ask whoever looks after the database to check the latest safeguards update has been applied.</Notice>}

      <section aria-labelledby="open-h" className="grid gap-3">
        <h2 id="open-h" className="font-semibold text-ink-900">
          To review ({open.length})
        </h2>
        {open.length === 0 && <p className="text-sm text-ink-600">Nothing waiting.</p>}
        {open.map((r) => (
          <Card key={r.flag_id}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-ink-900">{FLAG_LABELS[r.kind].label}</p>
                <p className="text-sm text-ink-600">
                  Loan: {r.deal_title}, flagged {formatDateTime(r.flagged_at)}
                </p>
              </div>
              <span className="rounded-md bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-700">Open</span>
            </div>
            <p className="mt-2 text-sm text-ink-800">{r.staff_note}</p>
            <p className="mt-1 text-xs text-ink-500">{FLAG_LABELS[r.kind].why}</p>
            <form action={reviewFlagAction} className="mt-3 grid gap-2">
              <input type="hidden" name="flagId" value={r.flag_id} />
              <label className="text-sm font-medium text-ink-800" htmlFor={`reason-${r.flag_id}`}>
                Reason (kept permanently)
              </label>
              <textarea id={`reason-${r.flag_id}`} name="reason" required minLength={5} maxLength={1000} rows={2} className="rounded-lg border border-line bg-white px-3 py-2 text-sm" />
              <div className="flex flex-wrap gap-2">
                <Button type="submit" name="outcome" value="cleared" size="sm">
                  Clear: no concern after review
                </Button>
                <Button type="submit" name="outcome" value="upheld" variant="danger" size="sm">
                  Keep as self-reported
                </Button>
              </div>
            </form>
          </Card>
        ))}
      </section>

      <section aria-labelledby="done-h" className="grid gap-3">
        <h2 id="done-h" className="font-semibold text-ink-900">
          Reviewed ({reviewed.length})
        </h2>
        {reviewed.map((r) => (
          <Card key={r.flag_id} className="text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p>
                <span className="font-semibold text-ink-900">{FLAG_LABELS[r.kind].label}</span>
                <span className="text-ink-500">, {r.deal_title}</span>
              </p>
              <span className={cx("rounded-md px-2.5 py-1 text-xs font-semibold", r.outcome === "upheld" ? "bg-rust-50 text-rust-700" : "bg-ink-100 text-ink-700")}>
                {r.outcome === "upheld" ? "Kept as self-reported" : "Cleared"} {r.reviewed_at ? formatDateTime(r.reviewed_at) : ""}
              </span>
            </div>
            <p className="mt-1 text-ink-700">{r.reason}</p>
          </Card>
        ))}
      </section>
      {links && links.length > 0 && (
        <section aria-labelledby="past-h" className="grid gap-3">
          <h2 id="past-h" className="font-semibold text-ink-900">
            Past loans between people who may be connected ({links.filter((l) => !l.outcome).length} to review)
          </h2>
          {links.map((l) => (
            <Card key={l.flag_id} className="text-sm">
              <p className="font-semibold text-ink-900">
                {l.operator_name} and {l.investor_name}, {Number(l.loans) === 1 ? "one past loan" : `${l.loans} past loans`}
              </p>
              <p className="mt-1 text-ink-700">
                {l.kind === "lender_is_officer" ? "One of them has the same name as a current officer of the other's company." : "They share a surname. That is common and often means nothing."} Flagged {formatDateTime(l.flagged_at)}.
              </p>
              {l.outcome ? (
                <p className="mt-2 text-ink-700">
                  <span className="font-semibold">{l.outcome === "upheld" ? "Kept as self-reported" : "Cleared"}</span> {l.decided_at ? formatDateTime(l.decided_at) : ""}: {l.reason}
                </p>
              ) : (
                <form action={decidePastLoansAction} className="mt-3 grid gap-2">
                  <input type="hidden" name="flagId" value={l.flag_id} />
                  <label className="font-medium text-ink-800" htmlFor={`past-${l.flag_id}`}>
                    Reason (kept permanently)
                  </label>
                  <textarea id={`past-${l.flag_id}`} name="reason" required minLength={5} maxLength={1000} rows={2} className="rounded-lg border border-line bg-white px-3 py-2" />
                  <div className="flex flex-wrap gap-2">
                    <Button type="submit" name="outcome" value="cleared" size="sm">
                      Clear: no concern after review
                    </Button>
                    <Button type="submit" name="outcome" value="upheld" variant="danger" size="sm">
                      Keep as self-reported
                    </Button>
                  </div>
                </form>
              )}
            </Card>
          ))}
        </section>
      )}
      <p className="text-sm">
        <Link href="/admin" className="underline">
          Back to the staff console
        </Link>
      </p>
    </div>
  );
}

export default function IntegrityPage({ searchParams }: PageProps<"/admin/integrity">) {
  return (
    <>
      <PageHeader title="Track record reviews" sub="Loans our checks picked for a look: a possible connection between the two sides, or an unusually fast repayment." />
      <Suspense fallback={<PageSkeleton />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}
