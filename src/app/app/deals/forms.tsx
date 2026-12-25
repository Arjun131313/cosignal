"use client";

import { createContext, useActionState, useContext, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { DealParty } from "@/lib/database.types";
import type { ActionChoice } from "@/lib/milestones";
import type { FormState } from "@/lib/validation";
import { forgetInvite, useInviteCode } from "@/lib/invite-link";
import { Button, Field, FormMessage } from "@/components/ui";
import { InvitePanel } from "@/components/invite-panel";
import { keepTyped } from "@/components/keep-typed";
import { createDealAction, joinDealAction, joinInvitedAction, recordMilestoneAction, recordTermsAction, renewInviteAction, sendMessageAction } from "./actions";

const initial: FormState = {};

type TermDefaults = { amount?: string; rate?: string; termMonths?: string; startOn?: string };

function TermsFields({ v, e }: { v: TermDefaults; e: Record<string, string[] | undefined> }) {
  return (
    <fieldset className="grid gap-4 sm:grid-cols-2">
      <legend className="mb-2 text-sm font-medium">The terms as you understand them</legend>
      <Field label="Amount lent (£)" name="amount" inputMode="numeric" defaultValue={v.amount} errors={e.amount} hint="Whole pounds, for example 25,000." />
      <Field label="Interest rate agreed (% a year)" name="rate" defaultValue={v.rate} errors={e.rate} hint="The rate the two of you agreed, for example 9.5." />
      <Field label="Term (months)" name="termMonths" inputMode="numeric" defaultValue={v.termMonths} errors={e.termMonths} />
      <Field label="Start date" name="startOn" type="date" defaultValue={v.startOn} errors={e.startOn} />
    </fieldset>
  );
}

/** `about` is the introduction the loan came from, so the record keeps the name of its project. */
export function NewDealForm({ sides, about }: { sides: DealParty[]; about?: { title: string; side: DealParty; introduction: string } }) {
  const [state, action, pending] = useActionState(createDealAction, initial);
  const v = state.values ?? {};
  const e = state.fieldErrors ?? {};
  if (state.ok && state.inviteCode) {
    const fromOperator = v.side === "operator";
    return (
      <InvitePanel
        code={state.inviteCode}
        what="loan"
        days={14}
        withLink={fromOperator}
        intro={
          fromOperator
            ? "Loan record started. Send your investor the invitation privately, for example by text or email. It opens a free account for them if they need one, and takes them to this loan."
            : "Loan record started. Send this code to the operator privately, for example by text or email. If they are not a member yet, they also need an invitation from us."
        }
        href={state.redirectTo ?? "/app/deals"}
        hrefLabel="Go to the record"
      />
    );
  }
  return (
    <form action={action} onSubmit={keepTyped(action)} noValidate className="grid gap-5" aria-label="Start a loan record">
      <FormMessage ok={state.ok} message={state.message} />
      {about && <input type="hidden" name="introductionId" value={about.introduction} />}
      <Field label="Name for this loan" name="title" defaultValue={v.title ?? about?.title} errors={e.title} hint="Something you will both recognise, for example 'Bridging loan, Leeds terrace'. Do not include personal or bank details." />
      <fieldset className="grid gap-2">
        <legend className="mb-1 text-sm font-medium">In this loan I am the</legend>
        {sides.map((s) => (
          <label key={s} className="flex items-center gap-2 text-sm">
            <input type="radio" name="side" value={s} defaultChecked={(v.side || about?.side) ? (v.side || about?.side) === s : sides.length === 1} />
            {s === "operator" ? "Operator (I borrowed the money)" : "Investor (I lent the money)"}
          </label>
        ))}
        {e.side?.[0] && <p className="text-sm text-rust-700">{e.side[0]}</p>}
      </fieldset>
      <TermsFields v={v} e={e} />
      <Button type="submit" disabled={pending}>
        {pending ? "Starting…" : "Start the record and get a code"}
      </Button>
    </form>
  );
}

/** For someone who lost the code before the other side joined. */
export function NewCodeForm({ dealId, fromOperator }: { dealId: string; fromOperator: boolean }) {
  const [state, action, pending] = useActionState(renewInviteAction, initial);
  if (state.ok && state.inviteCode) {
    return (
      <InvitePanel
        code={state.inviteCode}
        what="loan"
        days={14}
        withLink={fromOperator}
        intro={
          fromOperator
            ? "New code made. The old one no longer works. Send your investor the invitation privately, for example by text or email. It opens a free account for them if they need one, and takes them to this loan."
            : "New code made. The old one no longer works. Send this code to the operator privately, for example by text or email. If they are not a member yet, they also need an invitation from us."
        }
      />
    );
  }
  return (
    <form action={action} className="grid justify-items-start gap-2" aria-label="Make a new code">
      <input type="hidden" name="dealId" value={dealId} />
      <FormMessage ok={state.ok} message={state.message} />
      <Button type="submit" variant="secondary" size="sm" disabled={pending}>
        {pending ? "Making a new code…" : "Make a new code"}
      </Button>
      <p className="text-[0.8125rem] text-ink-500">Use this if the code is lost or has expired. The old code stops working, and the new one lasts 14 days.</p>
    </form>
  );
}

export function JoinDealForm() {
  const [state, action, pending] = useActionState(joinDealAction, initial);
  const router = useRouter();
  useEffect(() => {
    if (!state.ok || !state.redirectTo) return;
    forgetInvite();
    router.replace(state.redirectTo);
  }, [state, router]);
  const v = state.values ?? {};
  const e = state.fieldErrors ?? {};
  const invited = useInviteCode();
  return (
    <form action={action} onSubmit={keepTyped(action)} noValidate className="grid gap-5" aria-label="Join a loan record">
      <FormMessage ok={state.ok} message={state.message} />
      <Field key={invited} label="Code from the other party" name="code" autoComplete="off" defaultValue={v.code ?? invited} errors={e.code} hint="16 characters, for example 1A2B-3C4D-5E6F-7A8B." />
      <p className="text-sm text-ink-700">Type the terms as you understand them, without copying the other party&apos;s. If they differ, the record will say so until one of you corrects theirs.</p>
      <TermsFields v={v} e={e} />
      <Button type="submit" disabled={pending}>
        {pending ? "Joining…" : "Join the loan record"}
      </Button>
    </form>
  );
}

/** The same, for a lender whose account was opened by the operator's invitation. */
export function JoinInvitedForm({ dealId }: { dealId: string }) {
  const [state, action, pending] = useActionState(joinInvitedAction, initial);
  return (
    <form action={action} onSubmit={keepTyped(action)} noValidate className="grid gap-5" aria-label="Add your side of the loan">
      <input type="hidden" name="dealId" value={dealId} />
      <FormMessage ok={state.ok} message={state.message} />
      <TermsFields v={state.values ?? {}} e={state.fieldErrors ?? {}} />
      <Button type="submit" disabled={pending}>
        {pending ? "Recording…" : "Record my side"}
      </Button>
    </form>
  );
}

export function TermsCorrectionForm({ dealId, defaults }: { dealId: string; defaults: TermDefaults }) {
  const [state, action, pending] = useActionState(recordTermsAction, initial);
  const v = state.values ?? defaults;
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} onSubmit={keepTyped(action)} noValidate className="grid gap-4" aria-label="Correct your terms">
      <input type="hidden" name="dealId" value={dealId} />
      <FormMessage ok={state.ok} message={state.message} />
      <TermsFields v={v} e={e} />
      <Field label="Why it is changing" name="reason" defaultValue={state.values?.reason} errors={e.reason} hint="The other side reads this, and it stays in the history." />
      <Button type="submit" variant="secondary" disabled={pending}>
        {pending ? "Saving…" : "Save my corrected terms"}
      </Button>
    </form>
  );
}

const SAME_TERMS = "Recorded the same terms as the other side.";

/** Records the other side's changed terms as your own, in one press. */
export function SameTermsForm({ dealId, terms, words }: { dealId: string; terms: { amount: string; rate: string; termMonths: string; startOn: string }; words: string }) {
  const [state, action, pending] = useActionState(recordTermsAction, initial);
  return (
    <form action={action} className="mt-3 grid justify-items-start gap-3" aria-label="Record the same terms">
      <input type="hidden" name="dealId" value={dealId} />
      {Object.entries(terms).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <input type="hidden" name="reason" value={SAME_TERMS} />
      {!state.ok && <FormMessage ok={false} message={state.message} />}
      <p>{words}</p>
      <p className="text-ink-500">The history will say: “{SAME_TERMS}”</p>
      <Button type="submit" variant="secondary" size="sm" disabled={pending}>
        {pending ? "Recording…" : "Yes, record the same terms"}
      </Button>
    </form>
  );
}

const Recorded = createContext<(words: string) => void>(() => {});

/**
 * Recording a step moves it to another list, which takes its form off the page.
 * The "it worked" message is shown here, above the lists, so it stays.
 */
export function StepMessages({ children }: { children: React.ReactNode }) {
  const [words, setWords] = useState("");
  return (
    <Recorded.Provider value={setWords}>
      <div role="status"><FormMessage ok message={words} /></div>
      {children}
    </Recorded.Provider>
  );
}

function useRecordStep(title: string) {
  const tell = useContext(Recorded);
  return useActionState(async (prev: FormState, form: FormData) => {
    const result = await recordMilestoneAction(prev, form);
    tell(result.ok ? `Recorded: ${title}. The other side can see it now.` : "");
    return result;
  }, initial);
}

export function MilestoneActionForm({ dealId, milestoneId, title, actions, warning }: { dealId: string; milestoneId: string; title: string; actions: ActionChoice[]; warning?: string | null }) {
  const [state, action, pending] = useRecordStep(title);
  const [kind, setKind] = useState<string>(actions[0]?.kind ?? "confirm");
  // After recording, the choice just made may no longer be offered.
  const chosen = actions.find((a) => a.kind === kind) ?? actions[0];
  const noteRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (state.ok && noteRef.current) noteRef.current.value = "";
  }, [state]);
  if (!actions.length) return null;
  const noteId = `note-${milestoneId}`;
  return (
    <form action={action} onSubmit={keepTyped(action)} className="mt-3 grid gap-3 rounded-lg border border-line bg-paper p-4" aria-label={`Update: ${title}`}>
      <input type="hidden" name="dealId" value={dealId} />
      <input type="hidden" name="milestoneId" value={milestoneId} />
      {!state.ok && <FormMessage ok={false} message={state.message} />}
      <fieldset className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
        <legend className="sr-only">What do you want to record?</legend>
        {actions.map((a) => (
          <label key={a.kind} className="flex items-center gap-1.5">
            <input type="radio" name="kind" value={a.kind} checked={chosen?.kind === a.kind} onChange={() => setKind(a.kind)} />
            {a.label}
          </label>
        ))}
      </fieldset>
      {warning && chosen?.kind === "confirm" && <p className="rounded-lg bg-amber-100 px-3 py-2 text-sm text-amber-700">{warning}</p>}
      <div className="grid gap-1 text-sm">
        <label htmlFor={noteId} className="font-medium">
          {chosen?.needsNote ? "Note (required)" : "Note (optional)"}
        </label>
        <textarea
          ref={noteRef}
          id={noteId}
          name="note"
          rows={2}
          maxLength={1000}
          className="control"
          placeholder={chosen?.kind === "evidence" ? "Describe what you hold, for example 'solicitor's completion statement dated 3 March 2027'. Do not upload or paste the document." : undefined}
        />
      </div>
      <div>
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Recording…" : "Record"}
        </Button>
      </div>
    </form>
  );
}

/** The usual answer to the next step, in one press. Everything else is in the full form below it. */
export function ConfirmStepForm({ dealId, milestoneId, title, warning }: { dealId: string; milestoneId: string; title: string; warning?: string | null }) {
  const [state, action, pending] = useRecordStep(title);
  return (
    <form action={action} className="mt-3 grid justify-items-start gap-3" aria-label={`Confirm: ${title}`}>
      <input type="hidden" name="dealId" value={dealId} />
      <input type="hidden" name="milestoneId" value={milestoneId} />
      <input type="hidden" name="kind" value="confirm" />
      {!state.ok && <FormMessage ok={false} message={state.message} />}
      {warning && <p className="rounded-lg bg-amber-100 px-3 py-2 text-sm text-amber-700">{warning}</p>}
      <Button type="submit" disabled={pending}>
        {pending ? "Recording…" : "Yes, this has happened"}
      </Button>
    </form>
  );
}

export function MessageForm({ dealId }: { dealId: string }) {
  const [state, action, pending] = useActionState(sendMessageAction, initial);
  const ref = useRef<HTMLTextAreaElement>(null);
  const router = useRouter();
  useEffect(() => {
    if (state.ok && ref.current) {
      ref.current.value = "";
      router.refresh();
    }
  }, [state, router]);
  const error = state.ok ? undefined : state.fieldErrors?.body?.[0];
  return (
    <form action={action} onSubmit={keepTyped(action)} noValidate className="grid gap-2" aria-label="Send a message">
      <input type="hidden" name="dealId" value={dealId} />
      {!state.ok && <FormMessage ok={false} message={state.message} />}
      <label htmlFor="message-body" className="text-sm font-medium">
        Message
      </label>
      <textarea
        ref={ref}
        id="message-body"
        name="body"
        rows={3}
        maxLength={2000}
        defaultValue={state.ok ? "" : state.values?.body}
        aria-invalid={error ? true : undefined}
        className="control"
      />
      {error && <p className="text-sm text-rust-700">{error}</p>}
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Sending…" : "Send"}
        </Button>
      </div>
    </form>
  );
}
