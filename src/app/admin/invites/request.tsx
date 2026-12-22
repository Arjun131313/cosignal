"use client";

import { useActionState } from "react";
import { BRAND } from "@/lib/brand";
import { invitationEmail } from "@/lib/invitation-requests";
import { Button, FormMessage, buttonClass } from "@/components/ui";
import { answerRequestAction, type RequestAnswerState } from "./actions";

const initial: RequestAnswerState = {};

export function RequestAnswer({ id, email, about, detail, site, invited }: { id: string; email: string; about: string; detail: string; site: string; invited: string | null }) {
  const [state, action, pending] = useActionState(answerRequestAction, initial);
  return (
    <div className="grid gap-3 text-sm">
      <div>
        <h3 className="break-all font-semibold">{email}</h3>
        <p className="text-ink-600">
          {detail}
          {invited && `. Invited ${invited}, not joined yet`}
        </p>
      </div>
      {about && <blockquote className="whitespace-pre-line break-words rounded-md bg-paper p-3">{about}</blockquote>}
      {state.code ? (
        <div role="status" className="grid gap-2 rounded-md border border-line bg-paper p-4">
          <p>Send this code yourself. We show it once and it lasts 14 days.</p>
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
          {!invited && (
            <Button type="submit" size="sm" name="answer" value="yes" disabled={pending}>
              Make a code<span className="sr-only"> for {email}</span>
            </Button>
          )}
          <Button type="submit" size="sm" variant="ghost" name="answer" value="no" disabled={pending}>
            {invited ? "Delete request (the code still works)" : "Say no and delete"}<span className="sr-only"> the request from {email}</span>
          </Button>
        </form>
      )}
    </div>
  );
}
