"use client";

import Link from "next/link";
import { useActionState, useSyncExternalStore } from "react";
import { SIGN_UP_ACKNOWLEDGEMENT } from "@/lib/proposition";
import type { FormState } from "@/lib/validation";
import { Button, Field, FormMessage } from "@/components/ui";
import { resetRequestAction, signInAction, signUpAction, updatePasswordAction } from "./actions";

const initial: FormState = {};

export function SignUpForm() {
  const [state, action, pending] = useActionState(signUpAction, initial);
  if (state.ok) return <FormMessage ok message={state.message} />;
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} noValidate className="grid gap-4" aria-label="Create an account">
      <FormMessage ok={state.ok} message={state.message} />
      <Field label="Invitation code" name="inviteCode" autoComplete="off" defaultValue={state.values?.inviteCode} errors={e.inviteCode} hint="16 characters. It works once." />
      <Field label="Full name" name="fullName" autoComplete="name" defaultValue={state.values?.fullName} errors={e.fullName} hint="As it appears on your ID. Used to match you to company records." />
      <Field label="Email" name="email" type="email" autoComplete="email" defaultValue={state.values?.email} errors={e.email} />
      <Field label="Password" name="password" type="password" autoComplete="new-password" errors={e.password} hint="At least 12 characters, with a letter and a number." />
      <div className="grid gap-1">
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="terms" className="mt-1" aria-invalid={e.terms?.length ? true : undefined} aria-describedby={e.terms?.length ? "terms-error" : undefined} />
          <span>{SIGN_UP_ACKNOWLEDGEMENT}</span>
        </label>
        {e.terms?.length ? (
          <p id="terms-error" className="text-sm text-rust-700">
            {e.terms[0]}
          </p>
        ) : null}
      </div>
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
      <Button type="submit" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>
      <p className="flex flex-wrap justify-between gap-2 text-sm text-ink-500">
        <Link className="underline" href="/forgot-password">Forgotten your password?</Link>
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
      <Button type="submit" disabled={pending}>
        {pending ? "Sending…" : "Email me a reset link"}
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
      <Field label="New password" name="password" type="password" autoComplete="new-password" errors={e.password} hint="At least 12 characters, with a letter and a number." />
      <Field label="Repeat new password" name="confirm" type="password" autoComplete="new-password" errors={e.confirm} />
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save new password"}
      </Button>
    </form>
  );
}
