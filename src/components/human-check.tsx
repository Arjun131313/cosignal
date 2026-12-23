"use client";

import { useEffect, useRef, useState } from "react";
import { TOKEN_FIELD, humanCheckKey } from "@/lib/human-check";

type Turnstile = {
  render: (el: HTMLElement, options: Record<string, unknown>) => string | undefined;
  reset: (id: string) => void;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let loading: Promise<Turnstile> | null = null;

function load(): Promise<Turnstile> {
  loading ??= new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SRC;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("Turnstile did not start")));
    script.onerror = () => reject(new Error("Turnstile did not load"));
    document.head.append(script);
  }).catch((e) => {
    loading = null; // so the next form can try again
    throw e;
  });
  return loading;
}

/**
 * Puts a one-use token in the form around it. Pass the form's last answer as
 * `attempt`: each token works once, so every answer needs a new one.
 */
export function HumanCheck({ attempt }: { attempt: unknown }) {
  const key = humanCheckKey();
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<string | undefined>(undefined);
  const first = useRef(attempt);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!key) return;
    let gone = false;
    load().then(
      (t) => {
        if (gone || !box.current) return;
        widget.current = t.render(box.current, {
          sitekey: key,
          theme: "light",
          size: "flexible",
          "response-field-name": TOKEN_FIELD,
          callback: () => setFailed(false),
          "error-callback": () => setFailed(true),
        });
      },
      () => !gone && setFailed(true),
    );
    return () => {
      gone = true;
      if (widget.current) window.turnstile?.remove(widget.current);
      widget.current = undefined;
    };
  }, [key]);

  useEffect(() => {
    if (attempt === first.current) return;
    first.current = attempt;
    if (widget.current) window.turnstile?.reset(widget.current);
  }, [attempt]);

  if (!key) return null;
  return (
    <div className="grid gap-1.5">
      <div ref={box} data-testid="human-check" />
      {failed && (
        <p role="alert" className="text-sm text-rust-700">
          The check that you are a person could not load. Reload the page, or turn off any blocker for this page.
        </p>
      )}
      <noscript>
        <p className="text-sm text-rust-700">Turn on JavaScript to finish the check that you are a person.</p>
      </noscript>
    </div>
  );
}
