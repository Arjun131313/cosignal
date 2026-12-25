import { Check, CircleDashed, Clock, X } from "lucide-react";
import type { ApplicationCheck, ApplicationEvent, ApplicationStatus, CheckState } from "@/lib/database.types";
import { formatDateTime } from "@/lib/format";
import { CHECKS, CHECK_STATES, STATUSES, checkSummary, eventLabel } from "@/lib/verification";
import { cx } from "./ui";

const LOOK: Record<CheckState, { Icon: typeof Check; tone: string }> = {
  passed: { Icon: Check, tone: "text-signal-600" },
  needed: { Icon: CircleDashed, tone: "text-ink-400" },
  expired: { Icon: Clock, tone: "text-amber-700" },
  not_passed: { Icon: X, tone: "text-rust-700" },
};

/** Each check with when and how it was done, and what it does not show. */
export function CheckList({ checks, label }: { checks: readonly ApplicationCheck[]; label: string }) {
  return (
    <ul className="divide-y divide-line" aria-label={label}>
      {checks.map((c) => {
        const { Icon, tone } = LOOK[c.state];
        const about = CHECKS[c.kind];
        return (
          <li key={c.kind} className="flex gap-3 py-3.5 first:pt-0 last:pb-0">
            <Icon size={18} className={cx("mt-0.5 shrink-0", tone)} aria-hidden="true" />
            <div className="min-w-0 text-sm">
              <p className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-semibold text-ink-900">{about.label}</span>
                <span className={cx("font-medium", tone === "text-ink-400" ? "text-ink-600" : tone)}>{CHECK_STATES[c.state]}</span>
              </p>
              {c.state === "needed" ? <p className="mt-0.5 text-ink-700">{about.why}</p> : <p className="mt-0.5 text-ink-700">{checkSummary(c)}</p>}
              {c.scope && <p className="mt-0.5 break-words text-ink-700">{c.scope}</p>}
              <p className="mt-0.5 text-ink-500">{about.limit}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

const TONES = { good: "bg-signal-50 text-signal-700", wait: "bg-ink-100 text-ink-700", act: "bg-amber-50 text-amber-700", bad: "bg-rust-50 text-rust-700" };

export function StatusPill({ status }: { status: ApplicationStatus }) {
  const s = STATUSES[status];
  return <span className={cx("inline-flex rounded-full px-2.5 py-0.5 text-sm font-semibold", TONES[s.tone])}>{s.label}</span>;
}

export function ApplicationHistory({ events, forStaff = false }: { events: readonly (ApplicationEvent & { who?: string | null; shown?: boolean })[]; forStaff?: boolean }) {
  return (
    <ol className="grid gap-4 text-sm" aria-label="History">
      {[...events].reverse().map((e) => (
        <li key={e.id} className="border-l-2 border-line pl-3">
          <p className="font-semibold text-ink-900">
            {eventLabel(e.kind, forStaff)}
            {forStaff && e.shown === false && <span className="font-normal text-ink-500"> (staff only)</span>}
          </p>
          <p className="text-ink-500">
            {formatDateTime(e.at)}
            {forStaff && e.who && `, ${e.who}`}
          </p>
          {e.body && <p className="mt-1 whitespace-pre-line break-words text-ink-700">{e.body}</p>}
        </li>
      ))}
    </ol>
  );
}
