"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bookmark, BookmarkCheck, GitCompareArrows, Heart, Lock, X } from "lucide-react";
import { COMPARE_LIMIT, toggleSaved, useSaved, type SavedKind } from "./saved-store";
import { cx } from "../ui";

/** Save an operator or favourite a development. Stored in this browser only. */
export function SaveButton({ kind, slug, name, variant = "icon" }: { kind: Extract<SavedKind, "operators" | "developments">; slug: string; name: string; variant?: "icon" | "full" }) {
  const saved = useSaved()[kind].includes(slug);
  const verb = kind === "operators" ? "Save" : "Favourite";
  const Icon = kind === "operators" ? (saved ? BookmarkCheck : Bookmark) : Heart;
  const label = saved ? `${kind === "operators" ? "Saved" : "Favourited"}: ${name}` : `${verb} ${name}`;
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={variant === "icon" ? label : undefined}
      title={label}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleSaved(kind, slug);
      }}
      className={cx(
        "inline-flex items-center justify-center gap-1.5 rounded-md transition",
        variant === "icon" ? "h-9 w-9 bg-white/95 text-ink-900 shadow-[var(--shadow-card)] hover:scale-105" : "h-10 px-4 text-sm font-semibold ring-1 ring-inset ring-ink-200 hover:ring-ink-400",
        saved && variant === "full" && "bg-ink-900 text-white ring-ink-900",
      )}
    >
      <Icon size={16} aria-hidden="true" className={cx(saved && kind === "developments" && "fill-brick-600 text-brick-600", saved && variant === "full" && "fill-current text-white")} />
      {variant === "full" && (saved ? (kind === "operators" ? "Saved" : "Favourited") : verb)}
    </button>
  );
}

/** Operators and developments are compared separately: their facts are not alike. */
export type CompareKind = "operators" | "developments";
const LIST = { operators: "compare", developments: "compareDevs" } as const;

export function CompareButton({ slug, name, variant = "chip", kind = "operators" }: { slug: string; name: string; variant?: "chip" | "full"; kind?: CompareKind }) {
  const list = useSaved()[LIST[kind]];
  const on = list.includes(slug);
  const [refused, setRefused] = useState(false);
  return (
    <>
    <button
      type="button"
      aria-pressed={on}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setRefused(toggleSaved(LIST[kind], slug) === "full");
      }}
      className={cx(
        "inline-flex items-center gap-1.5 rounded-md font-medium ring-1 ring-inset transition",
        variant === "chip" ? "h-7 px-2.5 text-xs" : "h-10 px-4 text-sm font-semibold",
        on ? "bg-ink-900 text-white ring-ink-900" : "bg-white text-ink-800 ring-ink-200 hover:ring-ink-400",
      )}
    >
      <GitCompareArrows size={14} aria-hidden="true" />
      <span>{on ? "Comparing" : refused && list.length >= COMPARE_LIMIT ? `${COMPARE_LIMIT} chosen, remove one first` : "Compare"}</span>
      <span className="sr-only"> {name}</span>
    </button>
    <span role="status" className="sr-only">{refused && !on ? `You can compare ${COMPARE_LIMIT} ${kind}. Remove one first.` : ""}</span>
    </>
  );
}

/** Floating tray once something is in the comparison list. */
export function CompareTray({ names, kind = "operators" }: { names: Record<string, string>; kind?: CompareKind }) {
  const list = useSaved()[LIST[kind]];
  if (list.length === 0) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-30 flex justify-center px-4">
      <div role="region" aria-label="Comparison" className="pointer-events-auto flex max-w-full items-center gap-3 rounded-md bg-night py-2 pl-4 pr-2 text-sm text-white shadow-[var(--shadow-lift)]">
        <GitCompareArrows size={16} aria-hidden="true" />
        <span className="truncate">
          {list.length} of {COMPARE_LIMIT}: {list.map((s) => names[s] ?? s).join(", ")}
        </span>
        <Link href={kind === "operators" ? "/marketplace/compare" : "/marketplace/compare?show=developments"} className="shrink-0 rounded-md bg-white px-3 py-1.5 font-semibold text-night hover:bg-paper">
          Compare
        </Link>
      </div>
    </div>
  );
}

/**
 * Anything that would start a regulated activity (an introduction, an
 * expression of interest, an investment) opens this instead. Nothing is sent.
 */
export function DemoActionButton({
  children,
  what,
  className,
  body,
  simulate,
}: {
  children: React.ReactNode;
  what: string;
  className?: string;
  body?: React.ReactNode;
  /** Where the fictional simulation of this step continues, in this browser only. */
  simulate?: { href: string; label: string };
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        {children}
      </button>
      <dialog
        ref={ref}
        onClose={() => setOpen(false)}
        aria-labelledby="demo-dialog-title"
        className="m-auto w-[min(92vw,30rem)] rounded-2xl p-0 text-ink-900 shadow-[var(--shadow-lift)] backdrop:bg-night/60 backdrop:backdrop-blur-sm"
      >
        <div className="p-6">
          <div className="flex items-start justify-between gap-4">
            <span className="grid h-10 w-10 place-items-center rounded-md bg-brick-50 text-brick-600">
              <Lock size={18} aria-hidden="true" />
            </span>
            <button type="button" onClick={() => setOpen(false)} className="rounded-full p-1.5 text-ink-500 hover:bg-ink-100" aria-label="Close">
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          <h2 id="demo-dialog-title" className="mt-4 font-display text-xl">
            {what} is switched off in demonstration mode
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-700">
            {body ?? (
              <>
            This operator and development are fictional. When the marketplace goes live, this is where a verified investor would ask for an
            introduction. Introducing investors to property borrowers can be a regulated activity in the UK, so it stays switched off for real users until a
            specialist solicitor has advised in writing on how to do it lawfully.
              </>
            )}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-ink-700">Nothing has been sent and nobody has been contacted.</p>
          {simulate && (
            <p className="mt-2 text-sm leading-relaxed text-ink-700">
              You can still try every step with fictional people. The simulation runs in this browser only and sends nothing.
            </p>
          )}
          <div className="mt-5 flex flex-wrap gap-2">
            {simulate && (
              <Link href={simulate.href} onClick={() => setOpen(false)} className="inline-flex h-10 items-center rounded-md bg-ink-900 px-4 text-sm font-semibold text-white hover:bg-ink-800">
                {simulate.label}
              </Link>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              className={simulate ? "h-10 rounded-md px-4 text-sm font-semibold ring-1 ring-inset ring-ink-200 hover:ring-ink-400" : "h-10 rounded-md bg-ink-900 px-4 text-sm font-semibold text-white hover:bg-ink-800"}
            >
              Keep exploring
            </button>
            <Link href="/#pilot" onClick={() => setOpen(false)} className="inline-flex h-10 items-center rounded-md px-4 text-sm font-semibold ring-1 ring-inset ring-ink-200 hover:ring-ink-400">
              About the founding pilot
            </Link>
          </div>
        </div>
      </dialog>
    </>
  );
}
