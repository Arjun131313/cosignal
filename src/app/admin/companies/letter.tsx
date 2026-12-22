"use client";

import { useActionState } from "react";
import { BRAND } from "@/lib/brand";
import { Button, FormMessage } from "@/components/ui";
import { writeLetterAction, type LetterState } from "./actions";

const initial: LetterState = {};
/** Prints the letter alone, without the staff page around it. */
const PRINT = "@media print { body * { visibility: hidden } #company-letter, #company-letter * { visibility: visible } #company-letter { position: absolute; inset: 0; border: 0 } }";

export function LetterToPrint({ id, again, member, company, number, address, today, site }: { id: string; again: boolean; member: string; company: string; number: string; address: string[]; today: string; site: string }) {
  const [state, action, pending] = useActionState(writeLetterAction, initial);
  if (!state.code) {
    return (
      <form action={action} className="grid gap-2">
        <input type="hidden" name="id" value={id} />
        {again && <p className="text-sm text-ink-700">Writing another letter stops the code in the last one from working.</p>}
        <FormMessage message={state.message} />
        <div>
          <Button type="submit" variant={again ? "secondary" : "primary"} size="sm" disabled={pending}>
            {pending ? "Writing…" : again ? "Write another letter" : "Write the letter"}
          </Button>
        </div>
      </form>
    );
  }
  return (
    <div className="grid gap-3">
      <style>{PRINT}</style>
      <p role="status" className="text-sm font-semibold">
        Print this now and post it today. We show the code once, and the operator has been told it is coming.
      </p>
      <article id="company-letter" aria-label="Letter to print" className="grid max-w-2xl gap-4 rounded-md border border-line bg-white p-8 text-sm leading-relaxed text-ink-900">
        <address className="not-italic">
          The directors
          <br />
          {company}
          {address.map((line) => (
            <span key={line}>
              <br />
              {line}
            </span>
          ))}
        </address>
        <p>{today}</p>
        <p className="font-semibold">
          Your code for {BRAND}: {company}, company number {number}
        </p>
        <p>
          {member} has an account with {BRAND}, a record-keeping website for property loans, and says they run this company. We are writing to the registered office to check.
        </p>
        <p>
          <strong>If this is right</strong>, {member} should sign in at {site}, open the business page and enter this code within 30 days:
        </p>
        <p className="font-mono text-2xl tracking-wider" data-testid="letter-code">
          {state.code}
        </p>
        <p>
          <strong>If you do not know this person, or they do not act for the company</strong>, do not give anyone the code. Please tell us at {site}/contact and we will look into it.
        </p>
        <p>We will never ask you for money, bank details or identity documents because of this letter.</p>
        <p>{BRAND}</p>
      </article>
      <div>
        <Button type="button" onClick={() => window.print()}>
          Print
        </Button>
      </div>
    </div>
  );
}
