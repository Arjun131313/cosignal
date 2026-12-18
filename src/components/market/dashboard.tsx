import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cx } from "../ui";

export type NavItem = { id: string; label: string; icon: LucideIcon; count?: number };

/** Layout for the demonstration dashboards: a side menu of sections and a main column. */
export function DashboardShell({
  who,
  role,
  nav,
  switchTo,
  children,
}: {
  who: React.ReactNode;
  role: "investor" | "operator";
  nav: NavItem[];
  switchTo: { href: string; label: string };
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="min-w-0 lg:sticky lg:top-6 lg:self-start">
        <div className="rounded-[var(--radius-card)] border border-line bg-white p-4">{who}</div>
        <nav aria-label={`${role === "investor" ? "Investor" : "Operator"} dashboard`} className="no-scrollbar mt-4 overflow-x-auto">
          <ul className="flex gap-1 lg:flex-col">
            {nav.map((n) => (
              <li key={n.id} className="shrink-0">
                <a href={`#${n.id}`} className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-ink-700 hover:bg-white hover:text-ink-900">
                  <n.icon size={16} aria-hidden="true" className="text-ink-400" />
                  <span className="flex-1">{n.label}</span>
                  {n.count !== undefined && <span className="num rounded-full bg-ink-100 px-1.5 text-xs text-ink-700">{n.count}</span>}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <Link href={switchTo.href} className="mt-4 hidden rounded-lg border border-dashed border-ink-300 px-3 py-2 text-sm text-ink-700 hover:border-ink-500 lg:block">
          {switchTo.label}
        </Link>
      </aside>
      <div className="min-w-0 space-y-8">{children}</div>
    </div>
  );
}

export function Panel({ id, title, sub, action, children, className }: { id: string; title: string; sub?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section id={id} aria-labelledby={`h-${id}`} className={cx("scroll-mt-6 rounded-[var(--radius-card)] border border-line bg-white p-5 sm:p-6", className)}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id={`h-${id}`} className="font-semibold text-ink-900">
            {title}
          </h2>
          {sub && <p className="mt-0.5 text-sm text-ink-600">{sub}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Kpi({ label, value, note, tone }: { label: string; value: string; note?: string; tone?: "good" | "warn" }) {
  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-white p-4">
      <p className="text-xs text-ink-500">{label}</p>
      <p className={cx("num mt-1 font-display text-[1.7rem] leading-tight", tone === "good" ? "text-signal-700" : tone === "warn" ? "text-amber-700" : "text-ink-900")}>{value}</p>
      {note && <p className="mt-0.5 text-xs text-ink-500">{note}</p>}
    </div>
  );
}

/** Two small keys: filled when that side has confirmed. Green only when both have. */
export function KeysMini({ op, inv }: { op: boolean; inv: boolean }) {
  const both = op && inv;
  const dot = (on: boolean) => cx("h-2.5 w-2.5 rounded-full", on ? (both ? "bg-signal-600" : "bg-amber-600") : "bg-ink-200");
  return (
    <span className="inline-flex items-center gap-1" title={both ? "Confirmed by both sides" : op || inv ? "Confirmed by one side" : "Not confirmed yet"}>
      <span className={dot(op)} aria-hidden="true" />
      <span className={dot(inv)} aria-hidden="true" />
      <span className="sr-only">{both ? "Confirmed by both sides" : op || inv ? "Confirmed by one side only" : "Not confirmed yet"}</span>
    </span>
  );
}
