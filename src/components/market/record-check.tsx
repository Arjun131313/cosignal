"use client";

import { useState } from "react";
import { ExplainButton } from "@/components/explain-button";
import { checkCode, validUntil, type CodeCheck } from "@/lib/dated-record";
import { formatDate } from "@/lib/format";
import type { Operator } from "@/lib/marketplace";

/** Type in the code from a copy to see whether its figures still match. */
export function RecordCheck({ o, today }: { o: Operator; today: string }) {
  const [code, setCode] = useState("");
  const [result, setResult] = useState<{ state: CodeCheck; code: string } | null>(null);
  const day = (c: string) => `${c.trim().slice(0, 4)}-${c.trim().slice(4, 6)}-${c.trim().slice(6, 8)}`;
  return (
    <section aria-labelledby="h-check" className="mt-10 border-t border-line pt-6 print:hidden">
      <h2 id="h-check" className="text-xl font-semibold text-ink-900">
        Check a copy someone gave you
      </h2>
      <label htmlFor="record-code" className="mt-3 block text-sm font-medium text-ink-900">
        Code printed on the copy
      </label>
      <input
        id="record-code"
        className="control mb-3 mt-1 max-w-xs"
        value={code}
        autoComplete="off"
        onChange={(e) => {
          setCode(e.target.value);
          setResult(null);
        }}
      />
      <ExplainButton variant="secondary" missing={code.trim() ? null : "Type the code first."} onClick={() => setResult({ state: checkCode(o, code, today), code })}>
        Check the code
      </ExplainButton>
      {result && (
        <p role="status" className="mt-3 max-w-[65ch] text-ink-900" data-testid="record-check">
          {
            {
              current: `The code matches today’s figures. That copy is current until ${formatDate(validUntil(day(result.code)))}. Compare the figures on it with the ones above.`,
              out_of_date: "The figures have not changed, but the copy is more than 90 days old. Ask for a new one.",
              changed: "The code does not match. The figures have changed since that copy was made, or the code was typed wrongly. Use the figures above.",
              unreadable: "That is not a code from one of these copies. It looks like 20261217-AB12CD.",
            }[result.state]
          }
        </p>
      )}
      <p className="mt-3 max-w-[65ch] text-sm text-ink-600">The code catches a copy that is old. It is not a signature, and it cannot prove who made the copy, so always compare the figures.</p>
    </section>
  );
}
