"use client";

import { useState } from "react";

/** Copies this page's address. If the browser refuses, it shows the address to copy by hand. */
export function ShareButton({ path }: { path: string }) {
  const [state, setState] = useState<"yes" | "no" | null>(null);
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 text-sm">
      <button
        type="button"
        className="h-10 px-2 font-semibold text-ink-900 underline decoration-ink-300 underline-offset-4 hover:decoration-ink-900"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(new URL(path, window.location.origin).href);
            setState("yes");
          } catch {
            setState("no");
          }
        }}
      >
        Copy link
      </button>
      <span role="status" className="break-all text-ink-700">
        {state === "yes" && "Copied"}
        {state === "no" && `Copy this address: ${path}`}
      </span>
    </span>
  );
}
