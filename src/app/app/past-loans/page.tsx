import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import type { MyPastLoanRow, PastLoanOutcome } from "@/lib/database.types";
import { formatDate, formatPounds } from "@/lib/format";
import { PAST_RESULT, PAST_STATE } from "@/lib/past-loans";
import { requireMember } from "@/lib/session";
import { TonePill } from "@/components/deal-ui";
import { Card, Notice, PageHeader, PageSkeleton, buttonClass } from "@/components/ui";
import { AnswerForm, GroupActions } from "./forms";

export const metadata: Metadata = { title: "Past loans" };

const said = (outcome: PastLoanOutcome | null, on: string | null) =>
  outcome === "repaid" ? `repaid on ${formatDate(on)}` : outcome === "not_repaid" ? "not repaid in full" : outcome === "not_recognised" ? "does not recognise this loan" : "no answer yet";

function Loan({ l }: { l: MyPastLoanRow }) {
  const lender = l.my_side === "investor";
  const hidden = lender && !l.my_outcome;
  const form = <AnswerForm loanId={l.loan_id} title={l.title} outcome={l.my_outcome} repaidOn={l.my_repaid_on} lender={lender} />;
  return (
    <li className="grid gap-3 border-t border-line py-4 first:border-t-0 first:pt-0" data-testid="past-loan">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold text-ink-900">{l.title}</h3>
          <p className="text-sm text-ink-700">
            {formatPounds(Number(l.amount_pounds))}, from {formatDate(l.start_on)}, due back {formatDate(l.due_on)}
          </p>
        </div>
        {!hidden && <TonePill tone={PAST_STATE[l.state].tone}>{PAST_STATE[l.state].label}</TonePill>}
      </div>
      {hidden ? (
        <>
          <p className="text-sm text-ink-700">Answer from your own records. You see what the operator said once you have answered.</p>
          {form}
        </>
      ) : (
        <>
          <dl className="grid gap-1 text-sm text-ink-700">
            <div>
              <dt className="inline font-semibold">You: </dt>
              <dd className="inline">{l.my_outcome === "not_recognised" ? "you do not recognise this loan" : said(l.my_outcome, l.my_repaid_on)}</dd>
            </div>
            <div>
              <dt className="inline font-semibold">{lender ? "Operator: " : "Lender: "}</dt>
              <dd className="inline">{said(l.their_outcome, l.their_repaid_on)}</dd>
            </div>
            {l.state === "both" && l.result && (
              <div>
                <dt className="inline font-semibold">Result: </dt>
                <dd className="inline">{PAST_RESULT[l.result]}</dd>
              </div>
            )}
            {l.changes > 0 && <p className="text-xs text-ink-500">Answers changed {l.changes === 1 ? "once" : `${l.changes} times`}. Earlier answers are kept.</p>}
          </dl>
          <details className="fold text-sm">
            <summary>Change my answer</summary>
            <div className="mt-3">{form}</div>
          </details>
        </>
      )}
    </li>
  );
}

async function Content() {
  const { supabase, ctx } = await requireMember("/app/past-loans");
  const { data, error } = await supabase.rpc("my_past_loans");
  const operator = ctx.roles.includes("operator");
  const groups = new Map<string, MyPastLoanRow[]>();
  for (const l of data ?? []) groups.set(l.group_id, [...(groups.get(l.group_id) ?? []), l]);
  if (error) return <Notice kind="warn">We could not load your past loans just now. Please try again in a few minutes.</Notice>;
  return (
    <>
      <PageHeader
        title="Past loans"
        sub="Loans that ended before you started keeping records here. We never hold or move money."
        actions={
          <>
        {operator && (
          <Link href="/app/past-loans/new" className={buttonClass("primary")}>
            Add past loans
          </Link>
        )}
        {ctx.roles.includes("investor") && (
          <Link href="/app/past-loans/open" className={buttonClass("secondary")}>
            Enter a code
          </Link>
        )}
          </>
        }
      />
      <div className="grid gap-6">
        <Notice>
          Past loans are written down after they ended, so they are always shown apart from loan records and never added to those figures. You and the other side see each other&apos;s answers once the lender has answered. People the operator shares with see the result, or that the two answers differ. Earlier answers are kept.
        </Notice>
        {groups.size === 0 && (
          <Card className="border-dashed text-center">
            <p className="font-semibold text-ink-900">No past loans here yet</p>
            <p className="mx-auto mt-1 max-w-xl text-sm text-ink-700">
              {operator ? "Add loans that have already ended, then invite each lender to say what happened." : "If an operator you lent to sent you a code, enter it to say what happened."}
            </p>
          </Card>
        )}
        {[...groups].map(([id, loans]) => {
          const g = loans[0];
          const mine = g.my_side === "operator";
          const name = mine ? (g.label ?? "Lender") : (g.other_name ?? "Operator");
          return (
            <Card key={id}>
              <div className="mb-4">
                <h2 className="text-lg font-semibold text-ink-900">{mine ? name : `Loans to ${name}`}</h2>
                {mine && (
                  <p className="text-sm text-ink-600">
                    {g.joined
                      ? `${g.other_name ?? "Your lender"} has opened these${g.answered_any ? "" : ", but has not answered yet"}.`
                      : g.code_expires_at && new Date(g.code_expires_at) > new Date()
                        ? `Waiting for your lender. The invitation works until ${formatDate(g.code_expires_at)}.`
                        : "The invitation has run out. Make a new one to ask again."}
                  </p>
                )}
              </div>
              <ul>
                {loans.map((l) => (
                  <Loan key={l.loan_id} l={l} />
                ))}
              </ul>
              {mine && !g.answered_any && (
                <div className="border-t border-line pt-4">
                  <GroupActions groupId={id} label={name} joined={g.joined} canRemove={loans.every((l) => l.result === "repaid_by_due")} />
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </>
  );
}

export default function PastLoansPage() {
  return (
    <Suspense fallback={<PageSkeleton label="Loading past loans" />}>
        <Content />
      </Suspense>
  );
}
