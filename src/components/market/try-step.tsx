"use client";

import { useState } from "react";
import { INVESTOR_LOANS } from "@/lib/marketplace";
import { formatDate, formatPounds } from "@/lib/format";
import { TwoKeys } from "@/components/two-keys";
import { Button, cx } from "@/components/ui";

/** The same fictional loan as L-1042 on the demonstration dashboards. */
const LOAN = INVESTOR_LOANS.find((l) => l.id === "L-1042")!;

/** The whole idea in one press: the operator says a step has happened, and it counts once you agree. */
export function TryStep() {
  const [agreed, setAgreed] = useState(false);
  return (
    <figure data-testid="try-step" className="rounded-xl bg-white p-5 text-ink-900 shadow-[var(--shadow-window)] sm:p-6">
      <figcaption className="text-sm text-ink-600">
        Try it. You lent {formatPounds(LOAN.capital)}, due back on {formatDate(LOAN.due)}. <span className="whitespace-nowrap">This loan is made up.</span> Lending puts your capital at risk.
      </figcaption>
      <p className="mt-4 text-lg font-semibold leading-snug">The operator says building work has started. Do you agree?</p>
      <div className="mt-4 flex items-center gap-4">
        <TwoKeys op inv={agreed} size="lg" />
        <p role="status" className={cx("text-sm font-semibold", agreed ? "text-signal-700" : "text-amber-700")}>
          {agreed ? "Confirmed by both sides. Now it counts." : "Only the operator has confirmed. It does not count yet."}
        </p>
      </div>
      <div className="mt-5">
        {agreed ? (
          <Button variant="secondary" onClick={() => setAgreed(false)}>
            Start again
          </Button>
        ) : (
          <Button onClick={() => setAgreed(true)}>Yes, I agree</Button>
        )}
      </div>
    </figure>
  );
}
