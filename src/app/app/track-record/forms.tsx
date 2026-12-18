"use client";

import { useActionState, useState } from "react";
import { Copy } from "lucide-react";
import type { FormState } from "@/lib/validation";
import { Button, Field, FormMessage } from "@/components/ui";
import { createShareAction, revokeShareAction } from "./actions";

const initial: FormState = {};

export function CreateShareForm() {
  const [state, action, pending] = useActionState(createShareAction, initial);
  const [copied, setCopied] = useState(false);
  const url = state.shareToken ? `${window.location.origin}/app/shared/${state.shareToken.toLowerCase()}` : null;
  return (
    <div className="grid gap-4">
      <form action={action} className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <Field label="Who is this link for?" name="label" defaultValue={state.values?.label} errors={state.fieldErrors?.label} hint="Only you see this name. It helps you know which link to turn off later." />
        <Button type="submit" disabled={pending}>
          {pending ? "Making link…" : "Make a link"}
        </Button>
      </form>
      <FormMessage ok={state.ok} message={state.message} />
      {url && (
        <div className="rounded-md border border-dashed border-ink-300 bg-paper p-4">
          <p className="text-sm font-semibold text-ink-900">Your new link</p>
          <p className="mt-1 break-all font-mono text-sm text-ink-800" data-testid="share-url">
            {url}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                void navigator.clipboard?.writeText(url).then(() => setCopied(true));
              }}
            >
              <Copy size={14} aria-hidden="true" /> {copied ? "Copied" : "Copy link"}
            </Button>
            <span className="text-xs text-ink-500">People must sign in to open it. We do not show this link again.</span>
          </div>
        </div>
      )}
    </div>
  );
}

export function RevokeShareButton({ shareId, label }: { shareId: string; label: string }) {
  const [state, action, pending] = useActionState(revokeShareAction, initial);
  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="shareId" value={shareId} />
      <Button type="submit" variant="danger" size="sm" disabled={pending} aria-label={`Turn off the link for ${label}`}>
        {pending ? "Turning off…" : "Turn off"}
      </Button>
      {state.message && !state.ok && <span className="text-xs text-rust-700">{state.message}</span>}
    </form>
  );
}
