"use client";

import { useEffect, useRef } from "react";

const ASK = "Leave without saving? What you typed on this page will be lost.";

/** Goes inside a long form. Asks before leaving the page once something has been typed and not saved. `unsaved`: the last try to save failed. */
export function UnsavedGuard({ unsaved = false }: { unsaved?: boolean }) {
  const mark = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const form = mark.current?.closest("form");
    if (!form) return;
    let dirty = unsaved;
    const typed = () => void (dirty = true);
    const sent = () => void (dirty = false);
    const closing = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    // Links inside the site do not reload the page, so the browser would not ask.
    const followed = (e: MouseEvent) => {
      const link = (e.target as Element).closest?.("a[href]");
      if (!dirty || !link || link.getAttribute("href")!.startsWith("#") || link.getAttribute("target") === "_blank" || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (window.confirm(ASK)) dirty = false;
      else {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    form.addEventListener("input", typed);
    form.addEventListener("submit", sent);
    window.addEventListener("beforeunload", closing);
    document.addEventListener("click", followed, true);
    return () => {
      form.removeEventListener("input", typed);
      form.removeEventListener("submit", sent);
      window.removeEventListener("beforeunload", closing);
      document.removeEventListener("click", followed, true);
    };
  }, [unsaved]);
  return <span ref={mark} hidden />;
}
