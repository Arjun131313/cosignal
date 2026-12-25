"use client";

import { useState, useTransition } from "react";
import { CONSENT_WORDING } from "@/lib/email-list";
import { useLinkCode } from "@/lib/use-link-code";
import { Button, FormMessage } from "@/components/ui";
import { confirmListAction, leaveListAction } from "../link-actions";

export function ListChoice() {
  const code = useLinkCode();
  const [answer, setAnswer] = useState<{ ok: boolean; message: string }>();
  const [busy, start] = useTransition();
  if (code === "") return <FormMessage ok={false} message="This link is not complete. Open it again from our email." />;
  const press = (action: typeof confirmListAction, done: string) =>
    start(async () => {
      const r = await action(code ?? "");
      setAnswer(!r.ok ? { ok: false, message: "That did not work just now. Please try again in a few minutes." } : r.value ? { ok: true, message: done } : { ok: false, message: "This link does not match our list. Use the link in our newest email, or contact us to be taken off." });
    });
  return (
    <div className="grid gap-5">
      <FormMessage ok={answer?.ok} message={answer?.message} />
      {!answer?.ok && (
        <>
          <p className="text-ink-700">You are confirming: “{CONSENT_WORDING}”</p>
          <div className="flex flex-wrap gap-3">
            <Button size="lg" disabled={busy || code === null} onClick={() => press(confirmListAction, "Confirmed. You are on the list.")}>
              Confirm
            </Button>
            <Button size="lg" variant="secondary" disabled={busy || code === null} onClick={() => press(leaveListAction, "Done. We have deleted your address.")}>
              Take me off
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
