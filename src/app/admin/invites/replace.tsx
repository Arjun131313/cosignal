"use client";

import { useActionState } from "react";
import { Button, FormMessage } from "@/components/ui";
import { replaceInviteAction, type RequestAnswerState } from "./actions";

const initial: RequestAnswerState = {};

export function ReplaceInvite({ id, label }: { id: string; label: string }) {
  const [state, action, pending] = useActionState(replaceInviteAction, initial);
  if (state.code)
    return (
      <p role="status" className="text-sm">
        New code, shown once: <span className="font-mono font-semibold" data-testid="new-code">{state.code}</span>. The old one has stopped working.
      </p>
    );
  return (
    <form action={action}>
      <FormMessage ok={false} message={state.message} />
      <input type="hidden" name="inviteId" value={id} />
      <Button type="submit" variant="ghost" size="sm" disabled={pending}>
        Replace<span className="sr-only"> {label}</span>
      </Button>
    </form>
  );
}
