import { Check, MonitorPlay } from "lucide-react";
import { DEMONSTRATION_NOTE, DEMONSTRATION_ONLY, JOURNEY, LIVE_TODAY } from "@/lib/proposition";

/** The four-step journey, numbered, in the same words as the homepage. */
export function JourneySteps() {
  return (
    <ol className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
      {JOURNEY.map((j, i) => (
        <li key={j.key}>
          <div className="flex items-center gap-3" aria-hidden="true">
            <span className="num grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink-900 text-sm font-semibold text-white">{i + 1}</span>
            <span className="h-px flex-1 bg-line" />
          </div>
          <h3 className="font-display mt-5 text-xl text-ink-900">{j.title}</h3>
          <p className="mt-2 leading-relaxed text-ink-600">{j.text}</p>
        </li>
      ))}
    </ol>
  );
}

/** What works for real today, and what is a demonstration with fictional data. */
export function LiveVersusDemo() {
  return (
    <div className="grid gap-4 md:grid-cols-2" data-testid="live-vs-demo">
      <div className="rounded-[var(--radius-card)] border border-line bg-white p-5">
        <h3 className="flex items-center gap-2 font-semibold text-ink-900">
          <Check size={18} className="text-signal-700" aria-hidden="true" /> Works today, for your own loans
        </h3>
        <ul className="mt-3 space-y-2 text-sm text-ink-700">
          {LIVE_TODAY.map((t) => (
            <li key={t} className="flex gap-2">
              <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-ink-400" />
              {t}
            </li>
          ))}
        </ul>
      </div>
      <div className="rounded-[var(--radius-card)] border border-amber-600/30 bg-amber-50 p-5">
        <h3 className="flex items-center gap-2 font-semibold text-ink-900">
          <MonitorPlay size={18} className="text-amber-700" aria-hidden="true" /> Demonstration, with fictional data
        </h3>
        <ul className="mt-3 space-y-2 text-sm text-ink-700">
          {DEMONSTRATION_ONLY.map((t) => (
            <li key={t} className="flex gap-2">
              <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-600" />
              {t}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs leading-relaxed text-ink-600">{DEMONSTRATION_NOTE}</p>
      </div>
    </div>
  );
}
