"use client";

import { useState } from "react";
import { INVESTOR_LOANS, developmentBySlug, operatorBySlug, placeLabel } from "@/lib/marketplace";
import { formatDate, formatPounds } from "@/lib/format";
import { TwoKeys } from "@/components/two-keys";
import { Button, cx } from "@/components/ui";

/** The same fictional loan as L-1042 on the demonstration dashboards. */
const LOAN = INVESTOR_LOANS.find((l) => l.id === "L-1042")!;
const PROJECT = developmentBySlug(LOAN.developmentSlug)!;
const OPERATOR = operatorBySlug(LOAN.operatorSlug)!;

function Row({ title, note, op, inv, children }: { title: string; note: string; op: boolean; inv: boolean; children?: React.ReactNode }) {
  return (
    <li className={cx("px-5 sm:px-7", children ? "bg-paper py-5" : "py-3.5")}>
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className={cx("font-semibold text-ink-900", children ? "text-lg leading-snug" : undefined)}>{title}</p>
          <p className="text-sm text-ink-600">{note}</p>
        </div>
        <span className="flex shrink-0">
          <TwoKeys op={op} inv={inv} size={children ? "lg" : "sm"} />
        </span>
      </div>
      {children}
    </li>
  );
}

/** The whole idea in one press: a loan record with one step waiting for you. It counts once you agree. */
export function TryStep() {
  const [agreed, setAgreed] = useState(false);
  return (
    <figure data-testid="try-step" className="overflow-hidden rounded-xl border border-line bg-white text-ink-900 shadow-[var(--shadow-window)]">
      <figcaption className="border-b border-line px-5 py-5 sm:px-7">
        <p className="text-sm text-ink-600">Try it. You are the investor on this made-up loan.</p>
        <p className="mt-1 text-lg font-semibold leading-snug">
          {formatPounds(LOAN.capital)}, due back on {formatDate(LOAN.due)}
        </p>
        <p className="text-sm text-ink-600">
          {OPERATOR.company}, {PROJECT.title.toLowerCase().replace("hmo", "HMO")}, {placeLabel(PROJECT.place)}
        </p>
      </figcaption>
      <ol className="divide-y divide-line">
        <Row title="Money sent" note="You both confirmed it." op inv />
        <Row
          title="Building work started"
          note={agreed ? "You both confirmed it." : "The operator says yes. Do you agree?"}
          op
          inv={agreed}
        >
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-3">
            {agreed ? (
              <Button variant="secondary" onClick={() => setAgreed(false)}>
                Start again
              </Button>
            ) : (
              <Button onClick={() => setAgreed(true)}>Yes, I agree</Button>
            )}
            <p role="status" className={cx("text-sm font-semibold", agreed ? "text-signal-700" : "text-amber-700")}>
              {agreed ? "Confirmed by both sides. Now it counts." : "Only the operator has confirmed. It does not count yet."}
            </p>
          </div>
        </Row>
        <Row title="Money repaid" note="Not yet. Lending puts your capital at risk." op={false} inv={false} />
      </ol>
    </figure>
  );
}
