"use client";

import { useActionState, useState } from "react";
import { Copy } from "lucide-react";
import type { FormState } from "@/lib/validation";
import { Button, Field, FormMessage } from "@/components/ui";
import { createShareAction, revokeShareAction } from "./actions";

const initial: FormState = {};

export function CreateShareForm({ visitors }: { visitors: boolean }) {
  const [state, action, pending] = useActionState(createShareAction, initial);
  const [copied, setCopied] = useState(false);
  const forVisitors = state.values?.opens === "visitors";
  const url = state.shareToken ? `${window.location.origin}${forVisitors ? "" : "/app"}/shared/${state.shareToken.toLowerCase()}` : null;
  return (
    <div className="grid gap-4">
      <form action={action} className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-start">
        <Field label="Who is this link for?" name="label" defaultValue={state.values?.label} errors={state.fieldErrors?.label} hint="Only you see this name. It helps you know which link to turn off later." />
        <Button type="submit" disabled={pending} className="sm:mt-[1.625rem]">
          {pending ? "Making link…" : "Make a link"}
        </Button>
        {visitors && (
          <label className="flex items-start gap-2 text-sm text-ink-700 sm:col-span-2">
            <input type="checkbox" name="forVisitors" className="mt-0.5 h-4 w-4 accent-ink-900" />
            <span>
              Let people open it without an account, for example a bank or broker. <span className="text-ink-500">Anyone the link is passed to can then see your name, town, business details and whole track record, including delays, disputes, defaults and past loans, with rounded amounts. We do not count these openings. You can turn the link off, but not take back copies people have saved.</span>
            </span>
          </label>
        )}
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
            <span className="text-xs text-ink-500">{forVisitors ? "Anyone with this link can open it, with no account." : "People must sign in to open it."} We do not show this link again.</span>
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
