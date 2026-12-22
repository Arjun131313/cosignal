"use client";

import Link from "next/link";
import { useActionState } from "react";
import type { FormState } from "@/lib/validation";
import { Button, Field, FormMessage, Notice } from "@/components/ui";
import { makeBackupCodesAction, replaceLostPhoneAction } from "./actions";

const initial: FormState = {};

/** Make backup codes. They are shown once; making new ones ends the old ones. */
export function BackupCodes({ left }: { left: number | null }) {
  const [state, action, pending] = useActionState(makeBackupCodesAction, initial);
  const none = left === 0 && !state.backupCodes;
  return (
    <section aria-labelledby="h-backup" className="grid gap-3 border-t border-line pt-4">
      <h2 id="h-backup" className="font-semibold text-ink-900">
        Backup codes
      </h2>
      {none && (
        <Notice kind="warn" title="You have no backup codes">
          If you lose your phone, a backup code is the quickest way back into your account.
        </Notice>
      )}
      {state.backupCodes ? (
        <div role="status" className="grid gap-3 rounded-md border border-line bg-paper p-4 text-sm">
          <p>Write these down or print them, and keep them away from your phone. We show them once. Each works one time.</p>
          <ul className="grid gap-x-6 gap-y-1 font-mono text-base text-ink-900 sm:grid-cols-2" data-testid="backup-codes">
            {state.backupCodes.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>
      ) : (
        !none && left !== null && <p className="text-sm text-ink-700">{left === 1 ? "You have 1 unused code." : `You have ${left} unused codes.`} Making new ones stops the old ones working.</p>
      )}
      <FormMessage message={state.message} />
      {!state.backupCodes && (
        <form action={action}>
          <Button type="submit" variant={none ? "primary" : "secondary"} disabled={pending}>
            {pending ? "Making…" : left ? "Make new backup codes" : "Make backup codes"}
          </Button>
        </form>
      )}
    </section>
  );
}

/** For someone who has given their password but no longer has their authenticator app. */
export function LostPhone() {
  const [state, action, pending] = useActionState(replaceLostPhoneAction, initial);
  return (
    <details className="border-t border-line pt-4 text-sm" open={Boolean(state.message)}>
      <summary className="cursor-pointer font-semibold text-sky-700 hover:underline">Lost your phone?</summary>
      <form action={action} noValidate className="mt-3 grid gap-3" aria-label="Use a backup code">
        <p className="text-ink-700">Enter one of your backup codes. It removes the old authenticator app, then you set up a new one straight away.</p>
        <Field label="Backup code" name="backupCode" autoComplete="off" errors={state.fieldErrors?.backupCode} />
        <FormMessage message={state.message} />
        <div>
          <Button type="submit" variant="secondary" disabled={pending}>
            {pending ? "Checking…" : "Use this code"}
          </Button>
        </div>
        <p className="text-ink-500">No codes left? <Link href="/contact" className="underline">Write to us</Link>. We will need to check who you are before we can reset it.</p>
      </form>
    </details>
  );
}
