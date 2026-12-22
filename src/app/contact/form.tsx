"use client";

import { useActionState } from "react";
import { CONTACT_TOPICS } from "@/lib/contact";
import type { FormState } from "@/lib/validation";
import { Button, Field, FormMessage, Select } from "@/components/ui";
import { sendContactAction } from "./actions";

const initial: FormState = {};

/** `email` is the member's own address, which the reply goes to. Null for a visitor, who types one. */
export function ContactForm({ email }: { email: string | null }) {
  const [state, action, pending] = useActionState(sendContactAction, initial);
  if (state.ok) return <FormMessage ok message={state.message} />;
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} noValidate aria-label="Contact us" className="grid gap-4" key={JSON.stringify(state.values ?? {})}>
      <FormMessage ok={false} message={state.message} />
      <Select label="What is it about?" name="topic" value={state.values?.topic ?? ""} options={CONTACT_TOPICS} placeholder="Choose one" errors={e.topic} />
      {email ? (
        <p className="text-sm text-ink-700">
          We will reply to <span className="break-all font-semibold text-ink-900">{email}</span>.
        </p>
      ) : (
        <Field label="Your email" name="email" type="email" autoComplete="email" defaultValue={state.values?.email} errors={e.email} />
      )}
      <Field label="Message" name="body" as="textarea" rows={6} defaultValue={state.values?.body} errors={e.body} hint="Please do not send identity papers, bank details, passwords or codes." />
      <div className="hidden" aria-hidden="true">
        <label>
          Leave this empty
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <p className="text-xs text-ink-600">Only our staff read this, and they use your email address to reply. We keep your message and a note of what we did, and have not yet set how long for.</p>
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Sending…" : "Send message"}
        </Button>
      </div>
    </form>
  );
}
