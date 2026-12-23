"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { cx } from "./ui";

export const TAB_LIST = "no-scrollbar -mx-5 -mb-px flex overflow-x-auto px-5 text-sm sm:mx-0 sm:gap-1 sm:px-0";
export const tabClass = (on: boolean) =>
  cx("flex h-11 items-center whitespace-nowrap border-b-2 px-2.5 transition-colors", on ? "border-ink-900 font-semibold text-ink-900" : "border-transparent text-ink-600 hover:text-ink-900");

export type Part = {
  id: string;
  label: string;
  /** Anchors inside this part, so a link such as #step-3 opens the right one. */
  holds?: string[];
  content: React.ReactNode;
};

function subscribe(cb: () => void) {
  // Next.js does not notice a plain #link, and would put the old address (and so
  // the first part) back after the next form is sent. Its replaceState tells it.
  const changed = () => {
    window.history.replaceState(null, "", window.location.href);
    cb();
  };
  window.addEventListener("hashchange", changed);
  window.addEventListener("popstate", cb);
  return () => {
    window.removeEventListener("hashchange", changed);
    window.removeEventListener("popstate", cb);
  };
}

/**
 * One part of a long page at a time. The address carries the part (#history),
 * so Back and shared links work. Every part stays mounted, so a half-written
 * form survives a look at another part, and a printed page has all of them.
 */
export function Parts({ label, parts }: { label: string; parts: Part[] }) {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash.slice(1), () => "");
  const active = parts.find((p) => p.id === hash || p.holds?.includes(hash)) ?? parts[0];
  const seen = useRef("");
  // The browser cannot scroll to an anchor that was hidden when the link was pressed.
  useEffect(() => {
    if (seen.current === hash) return;
    seen.current = hash;
    if (!active.holds?.includes(hash)) return;
    const target = document.getElementById(hash);
    // A finished or later step sits in a closed list until somebody links to it.
    target?.parentElement?.closest("details")?.setAttribute("open", "");
    target?.scrollIntoView();
  }, [active, hash]);
  return (
    <div>
      <nav aria-label={label} className="mb-6 border-b border-line print:hidden">
        <ul className={TAB_LIST}>
          {parts.map((p) => (
            <li key={p.id} className="shrink-0">
              <a href={`#${p.id}`} aria-current={p.id === active.id ? "true" : undefined} className={tabClass(p.id === active.id)}>
                {p.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      {parts.map((p) => (
        <div key={p.id} hidden={p.id !== active.id} data-part={p.id} className="print:!block">
          {p.content}
        </div>
      ))}
    </div>
  );
}
