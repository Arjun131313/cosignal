"use client";

import { useState } from "react";
import { Share } from "lucide-react";
import { buttonClass } from "../ui";

/** Opens the phone's own share sheet, or copies the address. If the browser refuses both, it shows the address. */
export function ShareButton({ path, title, className }: { path: string; title: string; className?: string }) {
  const [state, setState] = useState<"yes" | "no" | null>(null);
  async function share() {
    const url = new URL(path, window.location.origin).href;
    if (typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (e) {
        // Closing the share sheet is a choice, not a failure.
        if (e instanceof DOMException && e.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setState("yes");
    } catch {
      setState("no");
    }
  }
  return (
    <>
      <button type="button" onClick={share} className={buttonClass("secondary", "md", className)}>
        <Share size={16} aria-hidden="true" />
        {state === "yes" ? "Link copied" : "Share profile"}
      </button>
      <span role="status" className="break-all text-sm text-ink-700 empty:hidden">
        {state === "yes" && <span className="sr-only">Link copied</span>}
        {state === "no" && `Copy this address: ${path}`}
      </span>
    </>
  );
}
