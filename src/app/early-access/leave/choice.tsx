"use client";

import { useState, useTransition } from "react";
import { useLinkCode } from "@/lib/use-link-code";
import { Button, FormMessage } from "@/components/ui";
import { leaveListAction } from "../link-actions";

/** A button rather than the link itself, because email programs open links on their own. */
export function LeaveList() {
  const code = useLinkCode();
  const [answer, setAnswer] = useState<{ ok: boolean; message: string }>();
  const [busy, start] = useTransition();
  if (code === "") return <FormMessage ok={false} message="This link is not complete. Open it again from our email." />;
  const leave = () =>
    start(async () => {
      const r = await leaveListAction(code ?? "");
      setAnswer(!r.ok ? { ok: false, message: "That did not work just now. Please try again in a few minutes." } : r.value ? { ok: true, message: "Done. Your address is off our list." } : { ok: false, message: "This link does not match our list. You may already be off it. If not, contact us and we will take you off." });
    });
  return (
    <div className="grid gap-5">
      <FormMessage ok={answer?.ok} message={answer?.message} />
      {!answer?.ok && (
        <Button size="lg" className="justify-self-start" disabled={busy || code === null} onClick={leave}>
          Take me off the list
        </Button>
      )}
    </div>
  );
}
