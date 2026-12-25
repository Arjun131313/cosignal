"use client";

import { useActionState } from "react";
import { BRAND } from "@/lib/brand";
import type { ApplicantState } from "@/lib/invites";
import { invitationEmail } from "@/lib/invitation-requests";
import { Button, FormMessage, buttonClass } from "@/components/ui";
import { answerRequestAction, type RequestAnswerState } from "./actions";

const initial: RequestAnswerState = {};

type Props = { id: string; email: string; name: string; about: string; detail: string; shared: boolean; site: string; state: ApplicantState; invited: string | null; emails: boolean };

export function RequestAnswer({ id, email, name, about, detail, shared, site, state: where, invited, emails }: Props) {
  const [state, action, pending] = useActionState(answerRequestAction, initial);
  return (
    <div className="grid gap-3 text-sm">
      <div>
        <h3 className="break-all font-semibold">{email}</h3>
        {name && <p>{name}</p>}
        <p className="text-ink-600">
          {detail}
          {invited && `. Invited ${invited}, not joined yet`}
        </p>
      </div>
      {shared && <p className="font-semibold text-amber-700">Another application has the same name. It may be the same person using two addresses.</p>}
      {where === "unconfirmed" && <p className="text-ink-600">They have not confirmed this address yet, so you cannot invite them. Somebody else may have typed it.</p>}
      {about && <blockquote className="whitespace-pre-line break-words rounded-md bg-paper p-3">{about}</blockquote>}
      {state.code ? (
        <div role="status" className="grid gap-2 rounded-md border border-line bg-paper p-4">
          <p>{emails ? "We are emailing the invitation. If it does not arrive, send this code yourself." : "Emails are off, so send this code yourself."} We show it once, it lasts 14 days and only this address can use it.</p>
          <p className="font-mono text-2xl tracking-widest text-ink-900" data-testid="request-code">
            {state.code}
          </p>
          <div>
            <a href={invitationEmail(email, state.code, BRAND, site)} className={buttonClass("primary", "sm")}>
              Write the email
            </a>
          </div>
        </div>
      ) : (
        <form action={action} className="flex flex-wrap gap-2">
          <FormMessage ok={false} message={state.message} />
          <input type="hidden" name="requestId" value={id} />
          {where === "ready" && (
            <Button type="submit" size="sm" name="answer" value="yes" disabled={pending}>
              Invite<span className="sr-only"> {email}</span>
            </Button>
          )}
          <Button type="submit" size="sm" variant="ghost" name="answer" value="no" disabled={pending}>
            {invited ? "Delete, and withdraw the invitation" : where === "ready" ? "Say no and delete" : "Delete"}<span className="sr-only"> the application from {email}</span>
          </Button>
        </form>
      )}
    </div>
  );
}
