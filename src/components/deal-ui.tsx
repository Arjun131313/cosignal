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
    <span className={cx("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1", TONES[s.tone])} data-status={status} title={s.help}>
      {s.label}
    </span>
  );
}

export function TonePill({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return <span className={cx("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1", TONES[tone])}>{children}</span>;
}

/** One party's key on a milestone: confirmed, disputed or not yet. */
export function KeyState({ who, position }: { who: string; position: "confirm" | "dispute" | null }) {
  const text = position === "confirm" ? "confirmed" : position === "dispute" ? "disputed" : "not yet";
  const tone = position === "confirm" ? "text-signal-700" : position === "dispute" ? "text-rust-700" : "text-ink-500";
  return (
    <span className="text-xs text-ink-500">
      {who}: <span className={cx("font-medium", tone)}>{text}</span>
    </span>
  );
}

export const RECORD_ONLY_NOTE = "We never hold or move money, set rates or sign anything. This is a record of what the two of you say happened.";
