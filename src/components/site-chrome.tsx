import Link from "next/link";
import { BRAND, TAGLINE } from "@/lib/brand";
import { Logo, buttonClass } from "./ui";
import { PublicNav } from "./public-nav";

export function TestVersionRibbon() {
  return (
    <div className="bg-ink-950 px-3 py-1.5 text-center text-xs text-ink-200">
      Early test version. Use fictional details only: please do not record real loans yet.
    </div>
  );
}

export function PublicHeader() {
  return (
    <header className="border-b border-line/70">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-6 py-4">
        <Link href="/" className="flex items-center gap-2 text-ink-900">
          <Logo />
          <span className="font-display text-[1.4rem]">{BRAND}</span>
        </Link>
        <nav aria-label="Public" className="hidden lg:block">
          <PublicNav />
        </nav>
        <div className="flex items-center gap-1 text-sm sm:gap-2">
          <Link href="/sign-in" className="rounded-md px-2.5 py-1.5 text-ink-700 hover:bg-ink-100 hover:text-ink-900">
            Sign in
          </Link>
          <Link href="/sign-up" className={buttonClass("primary", "sm")}>
            Create account
          </Link>
        </div>
      </div>
      <nav aria-label="Public, small screens" className="overflow-x-auto px-4 pb-2 lg:hidden">
        <PublicNav />
      </nav>
    </header>
  );
}

/** Ribbon, header, page body and footer for every public page. */
export function PublicPage({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <TestVersionRibbon />
      <PublicHeader />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}

/** A consistent opening for each public page. */
export function PublicHero({ title, children, aside }: { title: string; children?: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className="mx-auto grid max-w-6xl gap-10 px-6 pb-14 pt-12 lg:grid-cols-[1.1fr_1fr] lg:items-end lg:pt-16">
      <div>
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
      move money, and we do not give financial advice. Private loans can lose some or all of the money lent. Interest set out in a loan
      agreement is not guaranteed. Get independent legal and financial advice before lending.
    </p>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-line bg-white">
      <div className="mx-auto max-w-6xl space-y-2 px-6 py-8 text-xs text-ink-500">
        <nav aria-label="Footer" className="mb-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink-700">
          <Link href="/for-operators" className="hover:text-ink-900">For operators</Link>
          <Link href="/for-lenders" className="hover:text-ink-900">For lenders</Link>
          <Link href="/sample-profile" className="hover:text-ink-900">Sample profile</Link>
          <Link href="/discover" className="hover:text-ink-900">Discovery (not live)</Link>
          <Link href="/pricing" className="hover:text-ink-900">Pricing</Link>
          <Link href="/demo" className="hover:text-ink-900">Demo</Link>
          <Link href="/#checks" className="hover:text-ink-900">What our checks mean</Link>
        </nav>
        <Disclaimer />
        <p>
          Working name &ldquo;{BRAND}&rdquo; is a placeholder pending trade mark checks. {TAGLINE}
        </p>
      </div>
    </footer>
  );
}
