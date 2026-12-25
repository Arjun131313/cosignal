import { AlertTriangle } from "lucide-react";
import { disclosureScore, type Operator } from "@/lib/marketplace";
import { Tag } from "./primitives";

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** Everything on the record an investor should not miss. The only place these are worded, so no page can leave one out. */
export function exceptionsFor(o: Operator): { text: string; tone: "warn" | "bad"; detail: string }[] {
  const out: { text: string; tone: "warn" | "bad"; detail: string }[] = [];
  if (o.defaults > 0) out.push({ text: `${plural(o.defaults, "default")} on record`, tone: "bad", detail: "A loan was not repaid as agreed. This stays on the record, even if it was repaid later." });
  if (o.disputes.open > 0) out.push({ text: plural(o.disputes.open, "open dispute"), tone: "bad", detail: "The two sides disagree about a loan." });
  if (o.lateRepayments > 0) out.push({ text: plural(o.lateRepayments, "late repayment"), tone: "warn", detail: "Repaid after the first agreed date." });
  const ds = disclosureScore(o);
  if (ds !== null && ds < 1) {
    const gap = o.chargesRegistered - o.chargesRecorded;
    out.push({ text: `${plural(gap, "registered charge")} not shown`, tone: "warn", detail: "On the Companies House register, but not recorded here by the operator." });
  }
  // A check that needs attention for a reason none of the lines above gives.
  const covered = new Set([...(o.defaults || o.disputes.open || o.lateRepayments ? ["repayments"] : []), ...(ds !== null && ds < 1 ? ["charges"] : [])]);
  for (const c of o.checks) if (c.state === "attention" && !covered.has(c.key)) out.push({ text: `${c.label}: needs attention`, tone: "warn", detail: c.detail });
  return out;
}

export const repaidLine = (o: Operator) => (o.loansDue ? `${o.repaidOnTime} of ${o.loansDue} loans repaid on time` : "No loans due for repayment yet");

/** The repayment line with how it is known, so the figure never appears without its evidence. */
export function RepaidLine({ o, className }: { o: Operator; className?: string }) {
  return (
    <p className={className}>
      <span className="font-semibold text-ink-900">{repaidLine(o)}</span>
      {o.loansDue > 0 && <span className="text-sm text-ink-600">, confirmed by both sides</span>}
    </p>
  );
}

export function OperatorFlags({ o }: { o: Operator }) {
  const flags = exceptionsFor(o);
  if (flags.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Things to look at">
      {flags.map((f) => (
        <li key={f.text}>
          <Tag tone={f.tone}>
            <AlertTriangle size={13} aria-hidden="true" />
            {f.text}
          </Tag>
        </li>
      ))}
    </ul>
  );
}
