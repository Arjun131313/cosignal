"use client";

import { useEffect, useRef, useState } from "react";
import { cx } from "../ui";

/** Links to each part of a long page. The part being read is underlined. */
export function SectionNav({ sections, className }: { sections: readonly (readonly [string, string])[]; className?: string }) {
  const [at, setAt] = useState<string | null>(null);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const parts = sections.map(([id]) => document.getElementById(id)).filter((e): e is HTMLElement => e !== null);
    const seen = new Set<string>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) seen.add(e.target.id);
          else seen.delete(e.target.id);
        }
        setAt(parts.find((p) => seen.has(p.id))?.id ?? null);
      },
      { rootMargin: "-20% 0px -65% 0px" },
    );
    parts.forEach((p) => io.observe(p));
    return () => io.disconnect();
  }, [sections]);

  // Keep the current link in view on a phone. Moves the row only, never the page.
  useEffect(() => {
    const row = list.current;
    const link = at ? row?.querySelector<HTMLElement>(`a[href="#${at}"]`) : null;
    if (row && link) row.scrollTo({ left: link.offsetLeft - row.clientWidth / 2 + link.clientWidth / 2, behavior: "smooth" });
  }, [at]);

  return (
    <nav aria-label="On this page" className={cx("sticky top-16 z-20 border-b border-line bg-white/95 backdrop-blur", className)}>
      <ul ref={list} className="no-scrollbar relative flex gap-6 overflow-x-auto max-lg:px-5 max-lg:sm:px-8">
        {sections.map(([id, label]) => (
          <li key={id}>
            <a href={`#${id}`} aria-current={at === id ? "location" : undefined} className={cx("block whitespace-nowrap border-b-2 py-3.5 text-[0.9375rem] font-medium transition-colors", at === id ? "border-teal-600 text-ink-900" : "border-transparent text-ink-600 hover:text-ink-900")}>
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
