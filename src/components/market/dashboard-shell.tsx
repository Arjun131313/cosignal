"use client";

import Link from "next/link";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { cx } from "../ui";

export type DashboardView = {
  id: string;
  label: string;
  icon: React.ReactNode;
  count?: number;
  /** Anchors inside this view, so a link such as #calendar opens the right one. */
  holds?: string[];
  content: React.ReactNode;
};

function subscribe(cb: () => void) {
  window.addEventListener("hashchange", cb);
  window.addEventListener("popstate", cb);
  return () => {
    window.removeEventListener("hashchange", cb);
    window.removeEventListener("popstate", cb);
  };
}

/**
 * An app-style frame: a side menu and one view at a time. The address carries
 * the view (#reviews), so Back, Forward and shared links work. Every view stays
 * mounted, so a half-written form survives a look at another view.
 */
export function DashboardShell({
  title,
  note,
  label,
  who,
  views,
  switchTo,
  footer,
}: {
  title: string;
  note: React.ReactNode;
  label: string;
  who: React.ReactNode;
  views: DashboardView[];
  switchTo?: { href: string; label: string };
  footer?: React.ReactNode;
}) {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash.slice(1), () => "");
  const active = views.find((v) => v.id === hash || v.holds?.includes(hash)) ?? views[0];
  const seen = useRef(active.id);

  // The browser cannot scroll to an anchor that was hidden when the link was pressed.
  useEffect(() => {
    if (seen.current === active.id) return;
    seen.current = active.id;
    if (active.holds?.includes(hash)) document.getElementById(hash)?.scrollIntoView();
    else window.scrollTo({ top: 0 });
  }, [active, hash]);

  return (
    <div className="wrap grid grid-cols-1 lg:grid-cols-[14.5rem_minmax(0,1fr)]">
      <aside className="min-w-0 pt-5 lg:sticky lg:top-16 lg:h-[calc(100dvh-4rem)] lg:self-start lg:overflow-y-auto lg:py-6 lg:pr-5">
        {who}
        <nav aria-label={label} className="no-scrollbar -mx-5 mt-4 overflow-x-auto px-5 max-lg:border-b max-lg:border-line sm:-mx-8 sm:px-8 lg:mx-0 lg:mt-6 lg:px-0">
          <ul className="flex gap-0.5 lg:flex-col">
            {views.map((v) => {
              const on = v.id === active.id;
              return (
                <li key={v.id} className="shrink-0">
                  <a
                    href={`#${v.id}`}
                    aria-current={on ? "page" : undefined}
                    className={cx(
                      "flex items-center gap-2.5 px-3 py-2 text-sm transition-colors max-lg:border-b-2 lg:rounded-lg",
                      on ? "font-semibold text-ink-900 max-lg:border-ink-900 lg:bg-paper-2" : "text-ink-600 hover:text-ink-900 max-lg:border-transparent lg:hover:bg-paper",
                    )}
                  >
                    <span aria-hidden="true" className={cx("max-lg:hidden", on ? "text-ink-900" : "text-ink-500")}>
                      {v.icon}
                    </span>
                    <span className="flex-1 whitespace-nowrap">{v.label}</span>
                    {v.count !== undefined && v.count > 0 && <span className="num rounded-md bg-ink-100 px-1.5 text-xs font-medium text-ink-700">{v.count}</span>}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
        {switchTo && (
          <Link href={switchTo.href} className="mt-6 hidden rounded-lg px-3 py-2 text-sm font-medium text-ink-700 ring-1 ring-inset ring-line transition-colors hover:text-ink-900 hover:ring-ink-300 lg:block">
            {switchTo.label}
          </Link>
        )}
      </aside>
      <div className="min-w-0 border-line pb-16 pt-6 lg:min-h-[calc(100dvh-4rem)] lg:border-l lg:pl-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <h1 className="font-display text-2xl text-ink-900">{title}</h1>
          <p className="flex items-center gap-2 text-sm text-ink-600">{note}</p>
        </div>
        {views.map((v) => (
          <div key={v.id} hidden={v.id !== active.id} data-view={v.id}>
            <div className="space-y-6">{v.content}</div>
          </div>
        ))}
        {switchTo && (
          <Link href={switchTo.href} className="mt-6 inline-flex rounded-lg px-3 py-2 text-sm font-medium text-ink-700 ring-1 ring-inset ring-line lg:hidden">
            {switchTo.label}
          </Link>
        )}
        {footer && <div className="mt-8">{footer}</div>}
      </div>
    </div>
  );
}
