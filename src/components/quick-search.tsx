"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, CircleHelp, CornerDownLeft, FileText, Search, UserRound } from "lucide-react";
import { quickSearch, type SearchGroup } from "@/lib/quick-search";
import { cx } from "./ui";

const ICONS: Record<SearchGroup, typeof Search> = { Pages: FileText, Help: CircleHelp, Operators: UserRound, Developments: Building2 };

/** Search across pages, operators and developments. Opens from the header or with Ctrl K (⌘ K on a Mac). */
export function QuickSearch() {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const router = useRouter();
  const id = useId();
  const results = useMemo(() => (open ? quickSearch(q) : []), [open, q]);

  const show = () => {
    setQ("");
    setAt(0);
    setOpen(true);
    if (!dialog.current?.open) dialog.current?.showModal();
    input.current?.focus();
  };
  const close = () => dialog.current?.close();
  const go = (href: string) => {
    close();
    router.push(href);
  };

  useEffect(() => {
    const el = dialog.current;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (el?.open) el.close();
        else show();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      // Next keeps the previous page mounted but hidden: an open modal there would block the next one.
      if (el?.open) el.close();
    };
  }, []);

  const onInputKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const next = results.length ? (at + (e.key === "ArrowDown" ? 1 : -1) + results.length) % results.length : 0;
      setAt(next);
      document.getElementById(`${id}-${next}`)?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter" && results[at]) {
      e.preventDefault();
      go(results[at].href);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={show}
        aria-keyshortcuts="Control+K Meta+K"
        className="inline-flex h-9 items-center gap-2 rounded-lg px-2.5 text-sm text-ink-600 transition-colors hover:bg-ink-100 hover:text-ink-900 xl:bg-paper xl:ring-1 xl:ring-inset xl:ring-line xl:hover:ring-ink-300"
      >
        <Search size={16} aria-hidden="true" />
        <span className="sr-only xl:not-sr-only">Search</span>
        <kbd aria-hidden="true" className="ml-3 hidden rounded border border-line bg-white px-1.5 font-sans text-xs text-ink-500 xl:inline">
          Ctrl K
        </kbd>
      </button>
      <dialog
        ref={dialog}
        aria-label="Search Gablevest"
        onClose={() => setOpen(false)}
        onClick={(e) => e.target === e.currentTarget && close()}
        className="mx-auto mt-[12vh] w-[min(38rem,calc(100vw-2rem))] overflow-hidden rounded-xl bg-white p-0 text-ink-900 shadow-[var(--shadow-window)] panel-in"
      >
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search size={18} aria-hidden="true" className="shrink-0 text-ink-400" />
          <input
            ref={input}
            type="text"
            role="combobox"
            aria-expanded={results.length > 0}
            aria-controls={`${id}-list`}
            aria-activedescendant={results[at] ? `${id}-${at}` : undefined}
            aria-label="Search pages, operators and developments"
            autoComplete="off"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setAt(0);
            }}
            onKeyDown={onInputKey}
            placeholder="Search operators, developments and pages"
            className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-ink-500 focus-visible:outline-none"
          />
          <button type="button" onClick={close} className="rounded-md border border-line px-2 py-0.5 text-xs text-ink-600 hover:bg-paper">
            Close
          </button>
        </div>
        <div className="max-h-[min(26rem,60vh)] overflow-y-auto p-2" tabIndex={-1}>
          <ul id={`${id}-list`} role="listbox" aria-label="Results">
            {results.map((r, i) => {
              const Icon = ICONS[r.group];
              const first = q.trim() !== "" && r.group !== results[i - 1]?.group;
              return (
                <li key={r.href} role="presentation">
                  {first && (
                    <p role="presentation" className="px-3 pb-1 pt-3 text-xs font-medium text-ink-500">
                      {r.group}
                    </p>
                  )}
                  <div
                    id={`${id}-${i}`}
                    role="option"
                    aria-selected={i === at}
                    onMouseMove={() => i !== at && setAt(i)}
                    onClick={() => go(r.href)}
                    className={cx("flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm", i === at && "bg-ink-100")}
                  >
                    <Icon size={16} aria-hidden="true" className="shrink-0 text-ink-500" />
                    <span className="min-w-0 flex-1 truncate">
                      <span className="font-medium">{r.label}</span> <span className="text-ink-600">{r.hint}</span>
                    </span>
                    {i === at && <CornerDownLeft size={14} aria-hidden="true" className="shrink-0 text-ink-500" />}
                  </div>
                </li>
              );
            })}
          </ul>
          <p role="status" className={results.length ? "sr-only" : "px-3 py-8 text-center text-sm text-ink-600"}>
            {results.length ? `${results.length} results` : open ? "Nothing matches. Try a town, a company or a page name." : ""}
          </p>
        </div>
        <p className="border-t border-line bg-paper px-4 py-2.5 text-xs text-ink-600">Operators and developments are fictional.</p>
      </dialog>
    </>
  );
}
