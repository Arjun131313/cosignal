"use client";

import { useSyncExternalStore } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, Tooltip, XAxis, YAxis } from "recharts";

const noop = () => () => {};
/** Recharts makes random ids, so charts render only in the browser (a placeholder keeps the space). */
function useInBrowser() {
  return useSyncExternalStore(noop, () => true, () => false);
}

const pounds = (n: number) => (n >= 1_000_000 ? `£${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}m` : n >= 1000 ? `£${Math.round(n / 1000)}k` : `£${n}`);
const tick = { fill: "var(--color-ink-500)", fontSize: 12 };
const tip = { borderRadius: 10, borderColor: "var(--color-line)", fontSize: 13, boxShadow: "var(--shadow-card)" };

/** Capital raised and repaid each year. A table with the same numbers sits beside it for screen readers. */
export function RaisedRepaidChart({ data, height = 240 }: { data: { year: number; raised: number; repaid: number }[]; height?: number }) {
  const ok = useInBrowser();
  if (!ok) return <div aria-hidden="true" style={{ height }} className="rounded-lg bg-paper" />;
  return (
    <div aria-hidden="true" inert style={{ height }}>
      <BarChart responsive data={data} margin={{ top: 8, right: 4, bottom: 0, left: 4 }} style={{ width: "100%", height }} accessibilityLayer={false} barGap={3}>
        <CartesianGrid vertical={false} stroke="var(--color-line)" />
        <XAxis dataKey="year" tickLine={false} axisLine={false} tick={tick} />
        <YAxis tickFormatter={pounds} tickLine={false} axisLine={false} width={48} tick={tick} />
        <Tooltip cursor={{ fill: "var(--color-ink-100)" }} formatter={(v, name) => [`£${Number(v).toLocaleString("en-GB")}`, name === "raised" ? "Borrowed" : "Repaid"]} contentStyle={tip} />
        <Bar dataKey="raised" fill="var(--color-ink-300)" radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
        <Bar dataKey="repaid" fill="var(--color-signal-600)" radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
      </BarChart>
    </div>
  );
}

/** Monthly construction progress for a development. */
export function ProgressChart({ data, height = 180 }: { data: { month: string; progress: number }[]; height?: number }) {
  const ok = useInBrowser();
  if (!ok) return <div aria-hidden="true" style={{ height }} className="rounded-lg bg-paper" />;
  return (
    <div aria-hidden="true" inert style={{ height }}>
      <AreaChart responsive data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} style={{ width: "100%", height }} accessibilityLayer={false}>
        <defs>
          <linearGradient id="prog" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-brick-500)" stopOpacity={0.35} />
            <stop offset="100%" stopColor="var(--color-brick-500)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--color-line)" />
        <XAxis dataKey="month" tickLine={false} axisLine={false} tick={tick} />
        <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} tickLine={false} axisLine={false} width={40} tick={tick} />
        <Tooltip formatter={(v) => [`${v}% complete`, "Progress"]} contentStyle={tip} />
        <Area type="monotone" dataKey="progress" stroke="var(--color-brick-600)" strokeWidth={2} fill="url(#prog)" isAnimationActive={false} />
      </AreaChart>
    </div>
  );
}

/** Where the money goes, as a ring. The legend beside it carries the numbers. */
export function DonutChart({ data, height = 180 }: { data: { label: string; amount: number; color: string }[]; height?: number }) {
  const ok = useInBrowser();
  if (!ok) return <div aria-hidden="true" style={{ height, width: height }} className="rounded-full bg-paper" />;
  return (
    <div aria-hidden="true" inert style={{ height, width: height }}>
      <PieChart style={{ width: height, height }} accessibilityLayer={false}>
        <Pie data={data} dataKey="amount" nameKey="label" innerRadius="62%" outerRadius="100%" stroke="none" paddingAngle={2} isAnimationActive={false}>
          {data.map((d) => (
            <Cell key={d.label} fill={d.color} />
          ))}
        </Pie>
        <Tooltip formatter={(v) => `£${Number(v).toLocaleString("en-GB")}`} contentStyle={tip} />
      </PieChart>
    </div>
  );
}

/** Profile views (area) and saves (bars) by month, for the operator dashboard. */
export function ViewsChart({ data, height = 220 }: { data: { month: string; views: number; saves: number }[]; height?: number }) {
  const ok = useInBrowser();
  if (!ok) return <div aria-hidden="true" style={{ height }} className="rounded-lg bg-paper" />;
  return (
    <div aria-hidden="true" inert style={{ height }}>
      <AreaChart responsive data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} style={{ width: "100%", height }} accessibilityLayer={false}>
        <defs>
          <linearGradient id="views" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-sky-600)" stopOpacity={0.3} />
            <stop offset="100%" stopColor="var(--color-sky-600)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--color-line)" />
        <XAxis dataKey="month" tickLine={false} axisLine={false} tick={tick} />
        <YAxis tickLine={false} axisLine={false} width={36} tick={tick} />
        <Tooltip formatter={(v, name) => [String(v), name === "views" ? "Profile views" : "Saves"]} contentStyle={tip} />
        <Area type="monotone" dataKey="views" stroke="var(--color-sky-600)" strokeWidth={2} fill="url(#views)" isAnimationActive={false} />
        <Area type="monotone" dataKey="saves" stroke="var(--color-brick-600)" strokeWidth={2} fill="none" isAnimationActive={false} />
      </AreaChart>
    </div>
  );
}
