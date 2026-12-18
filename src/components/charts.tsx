"use client";

import { useSyncExternalStore } from "react";
import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from "recharts";
import { BASIS_LABELS, type Basis } from "@/lib/demo-data";

/** One fill per basis. Confirmed facts are green; self-reported is grey. */
export const BASIS_FILL: Record<Basis, string> = {
  verified: "var(--color-signal-700)",
  both: "var(--color-signal-400)",
  self_reported: "var(--color-ink-400)",
};

const ORDER: Basis[] = ["verified", "both", "self_reported"];

function pounds(n: number) {
  return n >= 1000 ? `£${Math.round(n / 1000)}k` : `£${n}`;
}

/**
 * Capital repaid per year, stacked by how we know about it. A table with the
 * same numbers sits next to every use of this chart, for screen readers.
 */
const noop = () => () => {};

/** True only in the browser. Recharts makes random ids, so it must not run during prerendering. */
function useInBrowser() {
  return useSyncExternalStore(noop, () => true, () => false);
}

export function RepaidByYearChart({ data, height = 220 }: { data: { year: string; self_reported: number; both: number; verified: number }[]; height?: number }) {
  const inBrowser = useInBrowser();
  if (!inBrowser) return <div aria-hidden="true" style={{ height }} className="rounded-md bg-paper" />;
  return (
    <div aria-hidden="true" style={{ height }}>
      <BarChart responsive data={data} margin={{ top: 8, right: 4, bottom: 0, left: 4 }} style={{ width: "100%", height }} accessibilityLayer={false}>
        <CartesianGrid vertical={false} stroke="var(--color-line)" />
        <XAxis dataKey="year" tickLine={false} axisLine={false} tick={{ fill: "var(--color-ink-500)", fontSize: 12 }} />
        <YAxis tickFormatter={pounds} tickLine={false} axisLine={false} width={44} tick={{ fill: "var(--color-ink-500)", fontSize: 12 }} />
        <Tooltip
          cursor={{ fill: "var(--color-ink-100)" }}
          formatter={(v, name) => [`£${Number(v).toLocaleString("en-GB")}`, BASIS_LABELS[name as Basis]?.label ?? String(name)]}
          contentStyle={{ borderRadius: 8, borderColor: "var(--color-line)", fontSize: 13 }}
        />
        {ORDER.map((b, i) => (
          <Bar key={b} dataKey={b} stackId="r" fill={BASIS_FILL[b]} radius={i === ORDER.length - 1 ? [3, 3, 0, 0] : 0} maxBarSize={56} isAnimationActive={false} />
        ))}
      </BarChart>
    </div>
  );
}

export function BasisLegend() {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-500">
      {ORDER.map((b) => (
        <li key={b} className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: BASIS_FILL[b] }} aria-hidden="true" />
          {BASIS_LABELS[b].label}
        </li>
      ))}
    </ul>
  );
}
