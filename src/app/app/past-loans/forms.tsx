"use client";

import { useActionState, useState } from "react";
import { useInviteCode } from "@/lib/invite-link";
import { MAX_ROWS } from "@/lib/past-loans";
import type { FormState } from "@/lib/validation";
import { InvitePanel } from "@/components/invite-panel";
import { keepTyped } from "@/components/keep-typed";
import { Button, Field, FormMessage } from "@/components/ui";
import { addPastLoansAction, answerPastLoanAction, openPastLoansAction, removePastLoansAction, renewCodeAction } from "./actions";

const initial: FormState = {};

function OutcomeRadios({ name, value, options, errors, legend }: { name: string; value?: string; options: readonly [string, string][]; errors?: string[]; legend: string }) {
  return (
    <fieldset className="grid content-start gap-2 text-sm">
      <legend className="mb-1 font-semibold">{legend}</legend>
      {options.map(([key, label]) => (
        <label key={key} className="flex items-center gap-2">
          <input type="radio" name={name} value={key} defaultChecked={value === key} />
          {label}
        </label>
      ))}
      {errors?.[0] && <p className="text-rust-700">{errors[0]}</p>}
    </fieldset>
  );
}

export function AddPastLoansForm() {
  const [state, action, pending] = useActionState(addPastLoansAction, initial);
  const [rows, setRows] = useState([1]);
  const v = state.values ?? {};
  const e = state.fieldErrors ?? {};
  if (state.ok && state.inviteCode) {
    return (
      <InvitePanel
        code={state.inviteCode}
        what="past-loans"
        days={30}
        intro="Past loans added as self-reported. Send this lender the invitation privately, for example by text or email. They say for themselves whether each loan was repaid, and when, before they see your answer."
        href="/app/past-loans"
        hrefLabel="See your past loans"
      />
    );
  }
  return (
    <form action={action} onSubmit={keepTyped(action)} noValidate className="grid gap-6" aria-label="Bring in past loans">
      <input type="hidden" name="rows" value={rows.join(",")} />
      <FormMessage ok={state.ok} message={state.message} />
      <Field label="Which lender is this?" name="label" defaultValue={v.label} errors={e.label} hint="Only you see this, for example 'J from the Leeds flat'. Add one lender at a time." />
      {rows.map((n, i) => (
        <fieldset key={n} className="grid gap-4 rounded-lg border border-line bg-paper p-4" data-testid="past-loan-row">
          <legend className="px-1 text-sm font-semibold text-ink-900">Loan {i + 1}</legend>
          <Field label="Name for this loan" name={`${n}.title`} defaultValue={v[`${n}.title`]} errors={e[`${n}.title`]} hint="Your lender sees this. No personal or bank details." />
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Amount (£)" name={`${n}.amount`} inputMode="numeric" defaultValue={v[`${n}.amount`]} errors={e[`${n}.amount`]} />
            <Field label="Start date" name={`${n}.start_on`} type="date" defaultValue={v[`${n}.start_on`]} errors={e[`${n}.start_on`]} />
            <Field label="Date it was due back" name={`${n}.due_on`} type="date" defaultValue={v[`${n}.due_on`]} errors={e[`${n}.due_on`]} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <OutcomeRadios
              legend="How it ended"
              name={`${n}.outcome`}
              value={v[`${n}.outcome`]}
              errors={e[`${n}.outcome`]}
              options={[
                ["repaid", "Repaid in full"],
                ["not_repaid", "Not repaid in full"],
              ]}
            />
            <Field label="Date it was repaid" name={`${n}.repaid_on`} type="date" defaultValue={v[`${n}.repaid_on`]} errors={e[`${n}.repaid_on`]} hint="Leave empty if it was not." />
          </div>
          {rows.length > 1 && (
            <div>
              <Button type="button" variant="ghost" size="sm" onClick={() => setRows(rows.filter((r) => r !== n))}>
                Take out loan {i + 1}
              </Button>
            </div>
          )}
        </fieldset>
      ))}
      <div className="flex flex-wrap gap-2">
        {rows.length < MAX_ROWS && (
          <Button type="button" variant="secondary" onClick={() => setRows([...rows, Math.max(...rows) + 1])}>
            Add another loan from this lender
          </Button>
        )}
        <Button type="submit" disabled={pending}>
          {pending ? "Adding…" : "Add and get an invitation"}
        </Button>
      </div>
    </form>
  );
}

export function OpenPastLoansForm() {
  const [state, action, pending] = useActionState(openPastLoansAction, initial);
  const invited = useInviteCode();
  return (
    <form action={action} onSubmit={keepTyped(action)} noValidate className="grid gap-5" aria-label="Open past loans">
      <FormMessage ok={state.ok} message={state.message} />
      <Field key={invited} label="Code from the operator" name="code" autoComplete="off" defaultValue={state.values?.code ?? invited} errors={state.fieldErrors?.code} hint="16 characters, for example 1A2B-3C4D-5E6F-7A8B." />
      <Button type="submit" disabled={pending}>
        {pending ? "Opening…" : "See the loans"}
      </Button>
    </form>
  );
}

export function AnswerForm({ loanId, title, outcome, repaidOn, lender }: { loanId: string; title: string; outcome: string | null; repaidOn: string | null; lender: boolean }) {
  const [state, action, pending] = useActionState(answerPastLoanAction, initial);
  const id = `repaid-${loanId}`;
  return (
    <form action={action} onSubmit={keepTyped(action)} noValidate className="grid gap-4" aria-label={`Your answer: ${title}`}>
      <input type="hidden" name="loanId" value={loanId} />
      <FormMessage ok={state.ok} message={state.message} />
      <div className="grid gap-4 sm:grid-cols-2">
        <OutcomeRadios
          legend="What happened?"
          name="outcome"
          value={state.values?.outcome ?? outcome ?? undefined}
          options={[["repaid", "Repaid in full"], ["not_repaid", "Not repaid in full"], ...(lender ? ([["not_recognised", "I do not recognise this loan"]] as [string, string][]) : [])]}
        />
        <div className="grid content-start gap-1.5 text-sm font-semibold">
          <label htmlFor={id}>Date it was repaid</label>
          <input id={id} name="repaidOn" type="date" defaultValue={state.values?.repaidOn ?? repaidOn ?? ""} className="rounded-lg border border-ink-200 bg-white px-3 py-2 font-normal" />
        </div>
      </div>
      <div>
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Saving…" : outcome ? "Change my answer" : "Record my answer"}
        </Button>
      </div>
    </form>
  );
}

/** Before the lender has answered anything, the operator can send a new link or take the loans out. */
export function GroupActions({ groupId, label, joined, canRemove }: { groupId: string; label: string; joined: boolean; canRemove: boolean }) {
  const [renewed, renew, renewing] = useActionState(renewCodeAction, initial);
  const [removed, remove, removing] = useActionState(removePastLoansAction, initial);
  const [asking, setAsking] = useState(false);
  if (renewed.ok && renewed.inviteCode) return <InvitePanel code={renewed.inviteCode} what="past-loans" days={30} intro={renewed.message ?? ""} />;
  return (
    <div className="grid gap-3">
      <FormMessage ok={false} message={(!renewed.ok && renewed.message) || (!removed.ok && removed.message) || undefined} />
      <div className="flex flex-wrap items-center gap-2">
        <form action={renew}>
          <input type="hidden" name="groupId" value={groupId} />
          <Button type="submit" size="sm" variant="secondary" disabled={renewing}>
            {joined ? "Wrong person? Make a new invitation" : "Make a new invitation"}
            <span className="sr-only"> for {label}</span>
          </Button>
        </form>
        {!canRemove ? (
          <p className="text-sm text-ink-600">One of these was late or not repaid, so they stay on your record.</p>
        ) : asking ? (
          <form action={remove} className="flex flex-wrap items-center gap-2">
            <input type="hidden" name="groupId" value={groupId} />
            <span className="text-sm text-ink-700">Take out every loan in this group?</span>
            <Button type="submit" size="sm" variant="danger" disabled={removing}>
              Yes, take them out
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setAsking(false)}>
              Keep them
            </Button>
          </form>
        ) : (
          <Button type="button" size="sm" variant="ghost" onClick={() => setAsking(true)}>
            Take them out<span className="sr-only">: {label}</span>
          </Button>
        )}
      </div>
    </div>
  );
}
