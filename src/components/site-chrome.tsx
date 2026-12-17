import Link from "next/link";
import { BRAND, TAGLINE } from "@/lib/brand";
import { Logo, buttonClass } from "./ui";

export function TestVersionRibbon() {
  return (
    <div className="bg-ink-950 px-3 py-1.5 text-center text-xs text-ink-200">
      Early test version. Use fictional details only: please do not record real loans yet.
    </div>
  );
}

export function PublicHeader() {
  return (
    <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-6 py-5">
      <Link href="/" className="flex items-center gap-2 text-ink-900">
        <Logo />
        <span className="font-display text-2xl">{BRAND}</span>
      </Link>
      <nav aria-label="Public" className="flex items-center gap-1 text-sm sm:gap-3">
        <Link href="/#how" className="hidden px-2 text-ink-700 hover:text-ink-900 sm:inline">
          How it works
        </Link>
        <Link href="/#checks" className="hidden px-2 text-ink-700 hover:text-ink-900 sm:inline">
          Our checks
        </Link>
        <Link href="/sign-in" className="px-2 text-ink-700 hover:text-ink-900">
          Sign in
        </Link>
        <Link href="/sign-up" className={buttonClass("primary", "sm")}>
          Create account
        </Link>
      </nav>
    </header>
  );
}

export function Disclaimer() {
  return (
    <p data-testid="disclaimer">
      <strong>Important:</strong> {BRAND} is a software and record-keeping service. It is not a lender, broker, fund or bank, we never hold or
      move money, and we do not give financial advice. Private loans can lose some or all of the money lent. Interest is contractually fixed,
      not guaranteed. Get independent legal and financial advice before lending.
    </p>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-line bg-white">
      <div className="mx-auto max-w-6xl space-y-2 px-6 py-8 text-xs text-ink-500">
        <Disclaimer />
        <p>
          Working name &ldquo;{BRAND}&rdquo; is a placeholder pending trade mark checks. {TAGLINE}
        </p>
      </div>
    </footer>
  );
}
