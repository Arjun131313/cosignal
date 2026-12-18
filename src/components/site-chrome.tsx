import Link from "next/link";
import { FlaskConical } from "lucide-react";
import { BRAND } from "@/lib/brand";
import { FOOTER_NAV } from "@/lib/site-nav";
import { Logo, buttonClass, cx } from "./ui";
import { PublicNav } from "./public-nav";
import { MobileMenu } from "./mobile-menu";

/**
 * Shown on every public page. The marketplace runs on fictional data with
 * introductions and investment switched off until specialist regulatory
 * advice says otherwise. This banner must stay prominent.
 */
export function DemoBanner() {
  return (
    <div data-testid="demo-banner" role="note" aria-label="Demonstration mode" className="border-b border-amber-500/30 bg-amber-50 text-ink-900">
      <div className="mx-auto flex max-w-7xl items-center justify-center gap-2.5 px-4 py-1.5 text-[0.8125rem] leading-snug">
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-700 px-2 py-0.5 text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-white">
          <FlaskConical size={12} aria-hidden="true" /> Demo
        </span>
        <p>
          <span className="sm:hidden">Demo marketplace: fictional data. No introductions or investment.</span>
          <span className="hidden sm:inline">Every operator, development and figure in the marketplace is fictional. Introductions and investment are off for real users.</span>{" "}
          <Link href="/trust#demonstration" className="font-semibold underline underline-offset-2 hover:no-underline">
            Why
          </Link>
        </p>
      </div>
    </div>
  );
}

/** Kept for pages that still import it: the demonstration banner replaces the old ribbon. */
export const TestVersionRibbon = DemoBanner;

export function PublicHeader({ tone = "light" }: { tone?: "light" | "dark" }) {
  const dark = tone === "dark";
  return (
    <header className={cx("relative z-40", dark ? "bg-night text-white" : "border-b border-line/70 bg-paper/90 backdrop-blur")}>
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-3 px-5 py-3.5 sm:px-6">
        <Link href="/" className={cx("flex items-center gap-2", dark ? "text-white" : "text-ink-900")}>
          <Logo />
          <span className="font-display text-[1.35rem]">{BRAND}</span>
        </Link>
        <nav aria-label="Public" className="hidden lg:block">
          <PublicNav tone={tone} />
        </nav>
        <div className="flex items-center gap-1 text-sm sm:gap-2">
          <Link href="/sign-in" className={cx("hidden rounded-full px-3 py-1.5 sm:inline-block", dark ? "text-white/80 hover:text-white" : "text-ink-700 hover:bg-ink-100 hover:text-ink-900")}>
            Sign in
          </Link>
          <Link
            href="/marketplace"
            className={cx("inline-flex h-9 items-center rounded-full px-4 font-semibold transition-colors", dark ? "bg-white text-night hover:bg-paper" : "bg-ink-900 text-white hover:bg-ink-800")}
          >
            Explore
          </Link>
          <MobileMenu tone={tone} />
        </div>
      </div>
    </header>
  );
}

/** Banner, header, page body and footer for every public page. */
export function PublicPage({ children, tone = "light" }: { children: React.ReactNode; tone?: "light" | "dark" }) {
  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <DemoBanner />
      <PublicHeader tone={tone} />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}

/** A consistent opening for each public page. */
export function PublicHero({ title, children, aside, eyebrow }: { title: string; children?: React.ReactNode; aside?: React.ReactNode; eyebrow?: string }) {
  return (
    <section className="mx-auto grid max-w-6xl gap-10 px-6 pb-14 pt-12 lg:grid-cols-[1.1fr_1fr] lg:items-end lg:pt-16">
      <div>
        {eyebrow && <p className="mb-3 text-sm font-semibold uppercase tracking-[0.12em] text-brick-600">{eyebrow}</p>}
        <h1 className="font-display text-[2.2rem] leading-[1.08] text-ink-900 sm:text-[2.8rem]">{title}</h1>
        {children && <div className="mt-5 max-w-[36rem] space-y-4 text-lg leading-relaxed text-ink-700">{children}</div>}
      </div>
      {aside}
    </section>
  );
}

export function Disclaimer() {
  return (
    <p data-testid="disclaimer">
      <strong>Important:</strong> {BRAND} is a software and record-keeping service. It is not a lender, broker, fund or bank, we never hold or
      move money, and we do not give financial advice. The marketplace is a demonstration: every operator, development and figure in it is
      fictional, and introductions and investment are switched off until we have specialist regulatory advice. Lending to property projects can
      lose some or all of the money lent. Interest set out in a loan agreement is not guaranteed. Past performance is not a reliable guide to
      the future. Get independent legal and financial advice before lending.
    </p>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-auto bg-night text-white/70">
      <div className="mx-auto grid max-w-7xl gap-10 px-6 py-12 lg:grid-cols-[1.2fr_2fr]">
        <div>
          <Link href="/" className="flex items-center gap-2 text-white">
            <Logo />
            <span className="font-display text-[1.35rem]">{BRAND}</span>
          </Link>
          <p className="mt-3 max-w-sm text-sm">Connecting property expertise with private capital, on a record both sides confirm.</p>
          <Link href="/marketplace" className={cx(buttonClass("secondary", "sm"), "mt-5 rounded-full")}>
            Explore the marketplace
          </Link>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-8 text-sm sm:grid-cols-3">
          {FOOTER_NAV.map((g) => (
            <div key={g.title}>
              <p className="mb-3 font-semibold text-white">{g.title}</p>
              <ul className="space-y-2">
                {g.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="hover:text-white">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto max-w-7xl space-y-2 px-6 py-6 text-xs leading-relaxed text-white/60">
          <Disclaimer />
          <p>Working name &ldquo;{BRAND}&rdquo; is a placeholder pending trade mark checks. Photographs from Unsplash: see photo credits.</p>
        </div>
      </div>
    </footer>
  );
}
