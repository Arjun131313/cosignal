"use client";

import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { Button, Field } from "@/components/ui";
import { requestIntroductionAction } from "./actions";

/** Asking for an introduction. The investor sees, word for word, what the operator will see before sending. */
export function AskForm({ listingId, reference, options }: { listingId: string; reference: string | null; options: { key: string; label: string; value: string }[] }) {
  const [shown, setShown] = useState<string[]>([]);
  return (
    <ActionForm action={requestIntroductionAction} label="Ask for an introduction">
      <input type="hidden" name="listingId" value={listingId} />
      <Field label="Your note to the operator" name="note" as="textarea" rows={3} hint="Leave out your name and contact details. If they accept, they see your name and you can message each other." />
      {options.length > 0 && (
        <fieldset className="grid gap-2 text-sm">
          <legend className="mb-1 font-semibold">What else to show them</legend>
          {options.map((o) => (
            <label key={o.key} className="flex items-start gap-3">
              <input
                type="checkbox"
                name="share"
                value={o.key}
                checked={shown.includes(o.key)}
                onChange={(e) => setShown((now) => (e.target.checked ? [...now, o.key] : now.filter((k) => k !== o.key)))}
                className="mt-0.5 h-4 w-4 accent-ink-900"
              />
              <span>
                {o.label}: <span className="text-ink-600">{o.value}</span>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      <div role="status" aria-label="What the operator will see" className="rounded-md border border-line bg-paper p-4 text-sm">
        <p className="font-semibold">What the operator will see</p>
        <ul className="mt-1.5 grid gap-1 text-ink-700">
          <li>{reference ? `Your reference, ${reference}` : "A reference we make for you"}, and that you are an approved member, which means our staff looked at who you are and at proof of funds</li>
          <li>Your note above</li>
          {options
            .filter((o) => shown.includes(o.key))
            .map((o) => (
              <li key={o.key}>
                {o.label}: {o.value}
              </li>
            ))}
        </ul>
        <p className="mt-2 text-ink-600">Not your name, your contact details, how much you might lend, or any document or balance.</p>
      </div>
      <p className="text-sm text-ink-500">Asking is not a commitment to lend. Your capital is at risk with any loan; take independent advice first.</p>
      <div>
        <Button type="submit">Ask for an introduction</Button>
      </div>
    </ActionForm>
  );
}
