import { DEMONSTRATION_NOTE, DEMONSTRATION_ONLY, LIVE_TODAY } from "@/lib/proposition";

/** Questions or moments on the left, a plain answer on the right. */
export function Rows({ items }: { items: readonly { t: string; d: string }[] }) {
  return (
    <dl className="divide-y divide-line border-y border-line">
      {items.map((i) => (
        <div key={i.t} className="grid gap-x-10 gap-y-1.5 py-5 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:py-6">
          <dt className="text-lg font-semibold leading-snug text-ink-900">{i.t}</dt>
          <dd className="max-w-[36rem] leading-relaxed text-ink-700">{i.d}</dd>
        </div>
      ))}
    </dl>
  );
}

/** What works for real today, and what is a demonstration with fictional data. */
export function LiveVersusDemo() {
  return (
    <div className="grid gap-x-14 gap-y-8 md:grid-cols-2" data-testid="live-vs-demo">
      <div>
        <h3 className="font-semibold text-ink-900">Works today, for your own loans</h3>
        <ul className="mt-2 divide-y divide-line text-ink-700">
          {LIVE_TODAY.map((t) => (
            <li key={t} className="py-2">
              {t}
            </li>
          ))}
        </ul>
      </div>
      <div>
        <h3 className="font-semibold text-amber-700">Demonstration, with fictional data</h3>
        <ul className="mt-2 divide-y divide-line text-ink-700">
          {DEMONSTRATION_ONLY.map((t) => (
            <li key={t} className="py-2">
              {t}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-sm leading-relaxed text-ink-600">{DEMONSTRATION_NOTE}</p>
      </div>
    </div>
  );
}
