"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import { MOBILE_EXTRA_NAV, PUBLIC_NAV } from "@/lib/site-nav";
import { cx } from "./ui";

/** Menu button and full-width panel for small screens. Closes on Escape, on outside tap and after navigating. */
export function MobileMenu({ tone = "light" }: { tone?: "light" | "dark" }) {
  const [open, setOpen] = useState(false);
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const pathname = usePathname();
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  // Navigating to another page closes the menu.
  const isOpen = open && openedOn === pathname;

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!panel.current?.contains(t) && !button.current?.contains(t)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [isOpen]);

  const dark = tone === "dark";
  const link = "block rounded-lg px-3 py-2.5 text-[0.95rem] text-ink-800 hover:bg-ink-100";
  return (
    <div className="lg:hidden">
      <button
        ref={button}
        type="button"
        aria-expanded={isOpen}
        aria-controls={id}
        onClick={() => {
          setOpenedOn(pathname);
          setOpen((o) => !(o && openedOn === pathname));
        }}
        className={cx("inline-flex h-9 w-9 items-center justify-center rounded-full", dark ? "text-white hover:bg-white/10" : "text-ink-900 hover:bg-ink-100")}
      >
        {isOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
        <span className="sr-only">{isOpen ? "Close menu" : "Open menu"}</span>
      </button>
      <div
        ref={panel}
        id={id}
        hidden={!isOpen}
        data-testid="mobile-menu"
        className="absolute inset-x-0 top-full z-30 max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-line bg-white px-4 pb-5 pt-2 text-ink-900 shadow-[var(--shadow-lift)]"
      >
        <nav aria-label="Menu">
          <ul className="grid gap-0.5">
            {PUBLIC_NAV.map((n) => (
              <li key={n.href}>
                <Link href={n.href} className={cx(link, pathname === n.href && "bg-ink-100 font-semibold")} aria-current={pathname === n.href ? "page" : undefined}>
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-4 px-3 text-xs font-semibold uppercase tracking-[0.12em] text-ink-500">Try the demonstration</p>
          <ul className="mt-1 grid gap-0.5">
            {MOBILE_EXTRA_NAV.map((n) => (
              <li key={n.href}>
                <Link href={n.href} className={link}>
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-4 grid grid-cols-2 gap-2 px-1">
            <Link href="/sign-in" className="inline-flex h-11 items-center justify-center rounded-full border border-line font-semibold">
              Sign in
            </Link>
            <Link href="/sign-up" className="inline-flex h-11 items-center justify-center rounded-full bg-ink-900 font-semibold text-white">
              Create account
            </Link>
          </div>
        </nav>
      </div>
    </div>
  );
}
