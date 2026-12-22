import { Check } from "lucide-react";
import { cx } from "./ui";

/**
 * The two-key mark: one key for each side, joined by a seal only when both
 * have confirmed. Green is used for "both" and nothing else.
 */
export function TwoKeys({ op, inv, size = "sm", verified }: { op: boolean; inv: boolean; size?: "sm" | "lg"; verified?: boolean }) {
  const both = op && inv;
  const lg = size === "lg";
  const key = (on: boolean) =>
    cx(
      "relative z-[1] grid shrink-0 place-items-center rounded-full transition-colors duration-300",
      lg ? "h-11 w-11" : "h-3.5 w-3.5",
      on ? (both ? cx("key-land text-white", verified ? "bg-sky-600" : "bg-signal-600") : "bg-amber-600 text-white") : lg ? "border-2 border-dashed border-ink-300 bg-white" : "border border-ink-400 bg-white",
    );
  return (
    <span className="inline-flex items-center" aria-hidden="true">
      <span key={`o${both}`} className={key(op)}>
        {lg && op && <Check size={20} strokeWidth={2.5} />}
      </span>
      <span className={cx("relative overflow-hidden bg-ink-200", lg ? "-mx-0.5 h-1.5 w-12" : "-mx-px h-0.5 w-2")}>
        <span className={cx("absolute inset-0 origin-left transition-transform duration-500", verified ? "bg-sky-600" : "bg-signal-600", both ? "scale-x-100" : "scale-x-0")} />
      </span>
      <span key={`i${both}`} className={key(inv)}>
        {lg && inv && <Check size={20} strokeWidth={2.5} />}
      </span>
    </span>
  );
}
