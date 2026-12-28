"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cx } from "./ui";

// Fetched when somebody opens it, so other pages do not carry the marketplace data.
const BrowsePanel = dynamic(() => import("./market/browse-panel"), { ssr: false, loading: () => <p className="wrap py-10 text-ink-600">Loading</p> });

/** The arrow beside "Marketplace" in the header. The word itself is still an ordinary link. */
export function BrowseMenu() {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("focusin", away);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("focusin", away);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={box}>
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls="browse-panel"
        aria-label="Browse by kind, area or record"
        onClick={() => setOpen(!open)}
        className="grid size-8 place-items-center rounded-lg text-ink-600 hover:bg-ink-100 hover:text-ink-900"
      >
        <ChevronDown size={17} aria-hidden="true" className={cx("transition-transform", open && "rotate-180")} />
      </button>
      <div id="browse-panel" hidden={!open} className="panel-in absolute inset-x-0 top-full max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-line bg-white shadow-[var(--shadow-lift)]">
        {open && <BrowsePanel onGo={() => setOpen(false)} />}
      </div>
    </div>
  );
}
