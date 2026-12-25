import type { MilestoneStatus } from "@/lib/database.types";
import { STATUS_LABELS, type Tone } from "@/lib/milestones";
import { cx } from "./ui";

const TONES: Record<Tone, string> = {
  signal: "bg-signal-50 text-signal-700 ring-signal-600/30",
  amber: "bg-amber-50 text-amber-700 ring-amber-600/30",
  rust: "bg-rust-50 text-rust-700 ring-rust-600/30",
  neutral: "bg-paper text-ink-700 ring-ink-200",
};

export function StatusPill({ status }: { status: MilestoneStatus }) {
  const s = STATUS_LABELS[status];
  return (
    <span className={cx("inline-flex items-center rounded-md sm:whitespace-nowrap px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset", TONES[s.tone])} data-status={status} title={s.help}>
      {s.label}
    </span>
  );
}

export function TonePill({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return <span className={cx("inline-flex items-center rounded-md sm:whitespace-nowrap px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset", TONES[tone])}>{children}</span>;
}

type Position = "confirm" | "dispute" | null;

/**
 * One party's key on a milestone. The shape carries the meaning as well as
 * the colour: a solid key = confirmed, a struck-through ring = disputed, a
 * dashed ring = not yet.
 */
export function KeySlot({ position, className, animate, fill = "var(--color-ink-900)" }: { position: Position; className?: string; animate?: boolean; fill?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={cx("h-5 w-5 shrink-0", animate && "anim-key", className)} aria-hidden="true">
      {position === "confirm" ? (
        <>
          <circle cx="10" cy="10" r="8" fill={fill} />
          <circle cx="10" cy="8.6" r="2" fill="var(--color-paper)" />
          <rect x="9.2" y="9.6" width="1.6" height="4" rx="0.8" fill="var(--color-paper)" />
        </>
      ) : position === "dispute" ? (
        <>
          <circle cx="10" cy="10" r="7.2" fill="var(--color-rust-50)" stroke="var(--color-rust-600)" strokeWidth="1.6" />
          <path d="M5.2 14.8 14.8 5.2" stroke="var(--color-rust-600)" strokeWidth="1.8" strokeLinecap="round" />
        </>
      ) : (
        <circle cx="10" cy="10" r="7.2" fill="none" stroke="var(--color-ink-300)" strokeWidth="1.4" strokeDasharray="2.6 2.2" />
      )}
    </svg>
  );
}

/** Both keys with the seal between them. The seal is green only when both parties confirmed. */
export function TwoKeys({ operator, investor, animate }: { operator: Position; investor: Position; animate?: boolean }) {
  const sealed = operator === "confirm" && investor === "confirm";
  const fill = sealed ? "var(--color-signal-600)" : "var(--color-amber-600)";
  return (
    <span className="inline-flex items-center" aria-hidden="true">
      <KeySlot position={operator} fill={fill} />
      <span className="relative mx-0.5 h-[3px] w-6 overflow-hidden rounded-full bg-ink-100">
        {sealed && <span className={cx("absolute inset-0 rounded-full bg-signal-600", animate && "anim-seal")} />}
      </span>
      <KeySlot position={investor} animate={animate} fill={fill} />
    </span>
  );
}

/** One party's key with a written label, for screen readers and for clarity. */
export function KeyState({ who, position }: { who: string; position: Position }) {
  const text = position === "confirm" ? "confirmed" : position === "dispute" ? "disputed" : "not yet";
  const tone = position === "confirm" ? "text-ink-900" : position === "dispute" ? "text-rust-700" : "text-ink-500";
  return (
    <span className="inline-flex items-center gap-1.5 text-[0.8125rem] text-ink-500">
      <KeySlot position={position} className="h-4 w-4" />
      {who}: <span className={cx("font-semibold", tone)}>{text}</span>
    </span>
  );
}

export const RECORD_ONLY_NOTE = "We never hold or move money, set rates or sign anything. This is a record of what the two of you say happened.";
