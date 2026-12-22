"use client";

import Link from "next/link";
import { Button, buttonClass } from "./ui";

/** Shown in place of a page that failed. The reference matches our own log, so it is worth quoting. */
export function WentWrong({ error, retry, home }: { error: unknown; retry: () => void; home: { href: string; label: string } }) {
  const reference = typeof error === "object" && error !== null && "digest" in error ? String(error.digest) : null;
  return (
    <section role="alert" className="py-10 sm:py-16">
      <h1 className="font-display text-[2rem] leading-tight text-ink-900 sm:text-[2.5rem]">This page did not load</h1>
      <p className="mt-4 max-w-lg text-ink-700">Something went wrong on our side. If you had just pressed a button, check whether it worked before you press it again.</p>
      {reference && (
        <p className="mt-3 text-sm text-ink-600">
          If you write to us about it, please quote reference <span className="font-mono text-ink-900">{reference}</span>.
        </p>
      )}
      <div className="mt-7 flex flex-wrap gap-3">
        <Button type="button" onClick={retry}>
          Try again
        </Button>
        <Link href={home.href} className={buttonClass("secondary")}>
          {home.label}
        </Link>
        <Link href="/contact" className={buttonClass("secondary")}>
          Contact us
        </Link>
      </div>
    </section>
  );
}
