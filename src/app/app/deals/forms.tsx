"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { DealParty } from "@/lib/database.types";
import type { ActionChoice } from "@/lib/milestones";
import type { FormState } from "@/lib/validation";
import { forgetInvite, inviteMessage, useInviteCode } from "@/lib/invite-link";
import { Button, Field, FormMessage, buttonClass } from "@/components/ui";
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

export function NewDealForm({ sides }: { sides: DealParty[] }) {
  const [state, action, pending] = useActionState(createDealAction, initial);
  const v = state.values ?? {};
  const e = state.fieldErrors ?? {};
  if (state.ok && state.inviteCode) return <InviteCodePanel code={state.inviteCode} fromOperator={v.side === "operator"} href={state.redirectTo ?? "/app/deals"} />;
  return (
    <form action={action} onSubmit={keepTyped(action)} noValidate className="grid gap-5" aria-label="Start a loan record">
      <FormMessage ok={state.ok} message={state.message} />
      <Field label="Name for this loan" name="title" defaultValue={v.title} errors={e.title} hint="Something you will both recognise, for example 'Bridging loan, Leeds terrace'. Do not include personal or bank details." />
      <fieldset className="grid gap-2">
        <legend className="mb-1 text-sm font-medium">In this loan I am the</legend>
        {sides.map((s) => (
          <label key={s} className="flex items-center gap-2 text-sm">
            <input type="radio" name="side" value={s} defaultChecked={v.side ? v.side === s : sides.length === 1} />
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
  if (state.ok && state.inviteCode) return <InviteCodePanel code={state.inviteCode} fromOperator={fromOperator} renewed />;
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

function InviteCodePanel({ code, fromOperator, href, renewed = false }: { code: string; fromOperator: boolean; href?: string; renewed?: boolean }) {
  const started = renewed ? "New code made. The old one no longer works." : "Loan record started.";
  const [copied, setCopied] = useState<"link" | "code" | null>(null);
  const copy = async (what: "link" | "code") => {
    await navigator.clipboard?.writeText(what === "code" ? code : inviteMessage(window.location.origin, code));
    setCopied(what);
  };
  return (
    <div className="grid gap-4" data-testid="invite-code-panel">
      <p role="status" className="rounded-lg bg-signal-50 px-3 py-2 text-sm text-signal-700">
        {fromOperator
          ? `${started} Send your investor the invitation privately, for example by text or email. It opens a free account for them if they need one, and takes them to this loan.`
          : `${started} Send this code to the operator privately, for example by text or email. If they are not a member yet, they also need an invitation from us.`}
      </p>
      <p className="rounded-lg border border-dashed border-ink-300 bg-paper px-4 py-6 text-center font-mono text-2xl tracking-[0.18em] text-ink-900 sm:text-3xl" data-testid="invite-code">
        {code}
      </p>
      <p className="text-sm text-ink-700">
        This is the only time we show the code: we keep only a scrambled copy. It works for one person and expires in 14 days. Check you are sending it to the right one. If it is lost, you can make a new one from the loan record.
      </p>
      <div className="flex flex-wrap gap-2">
        {fromOperator && (
          <Button type="button" onClick={() => copy("link")}>
            {copied === "link" ? "Copied" : "Copy the invitation"}
          </Button>
        )}
        <Button type="button" variant="secondary" onClick={() => copy("code")}>
          {copied === "code" ? "Copied" : "Copy only the code"}
        </Button>
        {href && (
          <Link href={href} className={buttonClass(fromOperator ? "ghost" : "primary")}>
            Go to the record
          </Link>
        )}
      </div>
    </div>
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
      <Button type="submit" variant="secondary" disabled={pending}>
        {pending ? "Saving…" : "Save my corrected terms"}
      </Button>
    </form>
  );
}

export function MilestoneActionForm({ dealId, milestoneId, title, actions, warning }: { dealId: string; milestoneId: string; title: string; actions: ActionChoice[]; warning?: string | null }) {
  const [state, action, pending] = useActionState(recordMilestoneAction, initial);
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
      <FormMessage ok={state.ok} message={state.message} />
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
          className="rounded-md border border-ink-200 bg-white px-3 py-2"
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
        className="rounded-md border border-ink-200 bg-white px-3 py-2"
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
