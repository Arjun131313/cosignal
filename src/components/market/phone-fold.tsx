"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cx } from "../ui";

/**
 * Detail that starts closed on a phone and is always open on a larger screen.
 * Never put a late repayment, a default, a dispute or a failed check in here:
 * those stay on the page at every size.
 */
export function PhoneFold({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const box = useRef<HTMLDivElement>(null);

  // A link to something inside opens it.
  useEffect(() => {
    const reveal = () => {
      const target = window.location.hash.slice(1);
      if (target && box.current?.querySelector(`[id="${CSS.escape(target)}"]`)) {
        setOpen(true);
        requestAnimationFrame(() => document.getElementById(target)?.scrollIntoView());
      }
    };
    const first = requestAnimationFrame(reveal);
    window.addEventListener("hashchange", reveal);
    return () => {
      cancelAnimationFrame(first);
      window.removeEventListener("hashchange", reveal);
    };
  }, []);

  return (
    <div className={className}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((x) => !x)}
        className="flex min-h-12 w-full items-center justify-between gap-4 border-y border-line text-left font-semibold text-ink-900 md:hidden"
      >
        {open ? label.replace(/^Show/, "Hide") : label}
        <ChevronDown size={18} aria-hidden="true" className={cx("shrink-0 text-ink-500 transition-transform", open && "rotate-180")} />
      </button>
      <div ref={box} id={id} className={cx(!open && "max-md:hidden", open && "max-md:pt-4")}>
        {children}
      </div>
    </div>
  );
}
