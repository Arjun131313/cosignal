"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { InvitationState, MemberRole } from "@/lib/database.types";
import { asRole, invitationWords } from "@/lib/invitation-state";
import { forgetInvite, useInviteCode } from "@/lib/invite-link";
import { LEGAL_PUBLISHED } from "@/lib/legal/published";
import { SIGN_UP_ACKNOWLEDGEMENT } from "@/lib/proposition";
import type { FormState } from "@/lib/validation";
import { Button, Field, FormMessage, Notice } from "@/components/ui";
import { NewPasswordField } from "@/components/password-field";
import { HumanCheck } from "@/components/human-check";
import { keepTyped } from "@/components/keep-typed";
import { checkInvitationAction } from "@/app/join/actions";
import { confirmAgainAction, resetRequestAction, signInAction, signUpAction, updatePasswordAction } from "./actions";

const initial: FormState = {};

/** Replaces the form once it is sent. Takes focus, so it is in view on a phone and read out by a screen reader. */
function CheckYourEmail({ email }: { email?: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "center" });
  }, []);
  return (
    <div className="grid gap-4">
      <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold text-ink-900 outline-none">
        Check your email
      </h2>
      <p className="text-ink-700">
        If {email ? <strong className="break-words font-semibold text-ink-900">{email}</strong> : "your address"} is new to us, we have sent it a link. Open it to confirm the address is yours. It works once.
      </p>
      <div>
        <p className="text-sm font-semibold text-ink-900">What happens then</p>
        <ul className="mt-2 grid list-disc gap-1.5 pl-5 text-sm text-ink-700">
          <li>The link opens a short list of what to do next.</li>
          <li>Operators set up two-step sign-in first, so have your phone with you.</li>
          <li>You do not need to send us any documents.</li>
        </ul>
      </div>
      <p className="text-sm text-ink-600">
        Nothing after a few minutes? Look in your spam folder. If the link does not work, try to{" "}
        <Link className="underline" href="/sign-in">
          sign in
        </Link>{" "}
        with the password you just chose, or{" "}
        <Link className="underline" href="/confirm-email">
          ask for a new link
        </Link>
        .
      </p>
    </div>
  );
}

/** What the invitation in this browser tab is for, so nobody fills in a form for one that will not work. */
function useInvitation(code: string) {
  const [found, setFound] = useState<{ code: string; state: InvitationState | null }>();
  useEffect(() => {
    if (code) void checkInvitationAction(code).then((state) => setFound({ code, state }), () => setFound(undefined));
  }, [code]);
  return found?.code === code ? found.state : null;
}

/** `open` once anybody may sign up. Until then every account needs an invitation, and the invitation decides the role. */
export function SignUpForm({ role, open }: { role: MemberRole; open: boolean }) {
  const [state, action, pending] = useActionState(signUpAction, initial);
  const invited = useInviteCode();
  const invitation = useInvitation(invited);
  const works = invitation?.state === "ready";
  useEffect(() => {
    if (state.ok) forgetInvite();
  }, [state.ok]);
  if (state.ok) return <CheckYourEmail email={state.values?.email} />;
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} onSubmit={keepTyped(action)} noValidate className="grid gap-4" aria-label="Create an account">
      <FormMessage ok={state.ok} message={state.message} />
      <input type="hidden" name="role" value={role} />
      {invitation && invitation.state !== "unknown" && (
        <Notice kind={works ? "info" : "warn"} title={invitationWords(invitation).title}>
          <p>{invitationWords(invitation).text}</p>
          {works && invitation.side !== role && <p>Your account will be {asRole(invitation.side)} account, whichever you chose before.</p>}
        </Notice>
      )}
      {!open && <Field key={invited} label="Invitation code" name="inviteCode" autoComplete="off" defaultValue={state.values?.inviteCode ?? invited} errors={e.inviteCode} hint="16 characters, from us or from the operator you lent to. It works once, and sets the role you join with." />}
      {open && <input type="hidden" name="inviteCode" value={works ? invited : ""} />}
      <Field label="Full name" name="fullName" autoComplete="name" defaultValue={state.values?.fullName} errors={e.fullName} hint="As it appears on your ID, because your checks compare the two." />
      <Field label="Email" name="email" type="email" autoComplete="email" defaultValue={state.values?.email} errors={e.email} />
      <NewPasswordField errors={e.password} />
      <div className="grid gap-1">
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="terms" className="mt-1" aria-invalid={e.terms?.length ? true : undefined} aria-describedby={e.terms?.length ? "terms-error" : undefined} />
          <span>{SIGN_UP_ACKNOWLEDGEMENT}</span>
        </label>
        {LEGAL_PUBLISHED && (
          <p className="text-sm text-ink-700">
            By creating an account you accept the <Link href="/terms" className="underline">member terms</Link>. The <Link href="/privacy" className="underline">privacy notice</Link> says how we use your information.
          </p>
        )}
        {e.terms?.length ? (
          <p id="terms-error" className="text-sm text-rust-700">
            {e.terms[0]}
          </p>
        ) : null}
      </div>
      <HumanCheck attempt={state} />
      <Button type="submit" disabled={pending}>
        {pending ? "Creating account…" : "Create account"}
      </Button>
      <p className="text-sm text-ink-500">
        Already a member? <Link className="underline" href="/sign-in">Sign in</Link>
      </p>
    </form>
  );
}

const noSubscribe = () => () => {};

/**
 * Where to go after signing in. The page passes it once the address has been
 * read on the server. The instant shell before that (the Suspense fallback)
 * passes nothing, so read it from the address bar instead: otherwise someone
 * who signs in before the page finishes loading lands on the dashboard rather
 * than the page they asked for. Before the page is interactive the field is
 * empty and the server action reads the address from the Referer header
 * instead (nextFromReferer). Either way it is checked with safeNextPath.
 */
function useNextFromUrl(): string {
  return useSyncExternalStore(
    noSubscribe,
    () => new URLSearchParams(window.location.search).get("next") ?? "/app",
    () => "",
  );
}

export function SignInForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(signInAction, initial);
  const nextFromUrl = useNextFromUrl();
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} noValidate className="grid gap-4" aria-label="Sign in">
      <input type="hidden" name="next" value={next ?? nextFromUrl} />
      <FormMessage ok={state.ok} message={state.message} />
      <Field label="Email" name="email" type="email" autoComplete="email" defaultValue={state.values?.email} errors={e.email} />
      <Field label="Password" name="password" type="password" autoComplete="current-password" errors={e.password} />
      <HumanCheck attempt={state} />
      <Button type="submit" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>
      <p className="flex flex-wrap justify-between gap-2 text-sm text-ink-500">
        <Link className="underline" href="/forgot-password">Forgotten your password?</Link>
        <Link className="underline" href="/confirm-email">Confirmation link not arrived?</Link>
        <Link className="underline" href="/sign-up">Create an account</Link>
      </p>
    </form>
  );
}

export function ResetRequestForm() {
  const [state, action, pending] = useActionState(resetRequestAction, initial);
  if (state.ok) return <FormMessage ok message={state.message} />;
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} noValidate className="grid gap-4" aria-label="Reset your password">
      <FormMessage ok={state.ok} message={state.message} />
      <Field label="Email" name="email" type="email" autoComplete="email" defaultValue={state.values?.email} errors={e.email} />
      <HumanCheck attempt={state} />
      <Button type="submit" disabled={pending}>
        {pending ? "Sending…" : "Email me a reset link"}
      </Button>
    </form>
  );
}

export function ConfirmAgainForm() {
  const [state, action, pending] = useActionState(confirmAgainAction, initial);
  if (state.ok) return <FormMessage ok message={state.message} />;
  return (
    <form action={action} noValidate className="grid gap-4" aria-label="Send the link again">
      <FormMessage ok={state.ok} message={state.message} />
      <Field label="Email" name="email" type="email" autoComplete="email" defaultValue={state.values?.email} errors={state.fieldErrors?.email} />
      <HumanCheck attempt={state} />
      <Button type="submit" disabled={pending}>
        {pending ? "Sending…" : "Send a new link"}
      </Button>
    </form>
  );
}

export function UpdatePasswordForm() {
  const [state, action, pending] = useActionState(updatePasswordAction, initial);
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} noValidate className="grid gap-4" aria-label="Choose a new password">
      <FormMessage ok={state.ok} message={state.message} />
      <NewPasswordField label="New password" errors={e.password} />
      <Field label="Repeat new password" name="confirm" type="password" autoComplete="new-password" errors={e.confirm} />
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save new password"}
      </Button>
    </form>
  );
}
