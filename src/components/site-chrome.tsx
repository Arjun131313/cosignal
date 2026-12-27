import Link from "next/link";
import { FlaskConical } from "lucide-react";
import { BRAND } from "@/lib/brand";
import { FOOTER_NAV, TRY_DEMO } from "@/lib/site-nav";
import { Logo, buttonClass } from "./ui";
import { PublicNav } from "./public-nav";
import { MobileMenu } from "./mobile-menu";
import { BottomNav } from "./market/phone-bar";
import { PhoneFold } from "./market/phone-fold";
import { QuickSearch } from "./quick-search";

/**
 * Shown on every public page but the one for adverts (founder, 27 December 2026). The marketplace runs on fictional data with
 * introductions and investment switched off until specialist regulatory
 * advice says otherwise. This banner must stay prominent.
 */
export function DemoBanner() {
  return (
    <div data-testid="demo-banner" role="region" aria-label="Demonstration mode" className="border-b border-amber-500/30 bg-amber-50 text-ink-900">
      <div className="wrap flex items-center justify-center gap-2.5 py-1.5 text-[0.8125rem] leading-snug">
        <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-amber-700 px-2 py-0.5 text-xs font-semibold text-white">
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

export function PublicHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/90 backdrop-blur-md">
      <div className="wrap flex h-16 items-center justify-between gap-3 max-[359px]:gap-1 max-[359px]:px-3">
        <Link href="/" className="flex items-center gap-2 text-ink-900 max-[359px]:gap-1.5">
          <Logo />
          <span className="font-display text-[1.2rem] max-[359px]:text-[0.9375rem]">{BRAND}</span>
        </Link>
        <nav aria-label="Public" className="hidden lg:block">
          <PublicNav />
        </nav>
        <div className="flex items-center gap-1 text-sm sm:gap-2">
          <QuickSearch />
          <Link href="/sign-in" className="hidden rounded-lg px-3 py-1.5 text-ink-700 transition-colors hover:bg-ink-100 hover:text-ink-900 sm:inline-block">
            Sign in
          </Link>
          <Link href={TRY_DEMO.href} className={buttonClass("primary", "sm", "h-9 px-3.5 max-[359px]:px-2.5")}>
            {TRY_DEMO.label}
          </Link>
          <MobileMenu />
        </div>
      </div>
    </header>
  );
}

/** Banner, header, page body and footer for every public page. A page with its own actions passes its own bar for phones. */
export function PublicPage({ children, phoneBar = <BottomNav /> }: { children: React.ReactNode; phoneBar?: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <DemoBanner />
      <PublicHeader />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter />
      <div aria-hidden="true" className="h-[var(--phone-bar,0px)] bg-paper" />
      {phoneBar}
    </div>
  );
}

/** For a page people reach from an advert: no menu and no demonstration banner (founder, 27 December 2026),
 * so nothing on it may be made up without saying so beside it. The legal notice stays. */
export function AdvertPage({ note, children }: { note: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <header className="border-b border-line">
        <div className="wrap flex h-14 items-center justify-between gap-4 sm:h-16">
          <Link href="/" className="flex items-center gap-2 text-ink-900">
            <Logo />
            <span className="font-display text-[1.2rem]">{BRAND}</span>
          </Link>
          <p className="text-sm font-semibold text-ink-700">{note}</p>
        </div>
      </header>
      <main id="main" className="flex-1">
        {children}
      </main>
      <footer className="border-t border-line bg-paper text-ink-600">
        <div className="wrap space-y-4 py-8 text-xs leading-relaxed">
          <nav aria-label="Footer">
            <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
              {ADVERT_LINKS.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="transition-colors hover:text-ink-900">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <Disclaimer risks={false} />
          <p>Capital at risk</p>
        </div>
      </footer>
    </div>
  );
}

const ADVERT_LINKS = [
  { href: "/risks", label: "The risks of lending" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
  { href: "/early-access/privacy", label: "Privacy" },
  { href: "/cookies", label: "Cookies" },
  { href: "/accessibility", label: "Accessibility" },
  { href: "/credits", label: "Photo credits" },
] as const;

/** A consistent opening for each public page. */
export function PublicHero({ title, children, aside }: { title: string; children?: React.ReactNode; aside?: React.ReactNode; eyebrow?: string }) {
  return (
    <section className="wrap grid gap-10 pb-14 pt-12 lg:grid-cols-[1.1fr_1fr] lg:items-end lg:pt-20">
      <div>
        <h1 className="font-display text-[2.25rem] leading-[1.05] text-ink-900 sm:text-[3.25rem]">{title}</h1>
        {children && <div className="mt-5 max-w-[36rem] space-y-4 text-lg leading-relaxed text-ink-600">{children}</div>}
      </div>
      {aside}
    </section>
  );
}

/** `risks` is off on the advert page only, which says "Capital at risk" instead (founder, 27 December 2026). Every other page keeps the warnings. */
export function Disclaimer({ risks = true }: { risks?: boolean }) {
  return (
    <p data-testid="disclaimer" className="gap-12 lg:columns-2">
      <strong>Important:</strong> {BRAND} is a software and record-keeping service. It is not a lender, broker, fund or bank, we never hold or
      move money, and we do not give financial advice. The marketplace is a demonstration: every operator, development and figure in it is
      fictional, and introductions and investment are switched off until we have specialist regulatory advice.
      {risks &&
        " Lending to property projects can lose some or all of the money lent. Interest set out in a loan agreement is not guaranteed. Past performance is not a reliable guide to the future. Get independent legal and financial advice before lending."}
    </p>
  );
}

function FooterLinks({ groups }: { groups: readonly { title: string; links: readonly { href: string; label: string }[] }[] }) {
  return (
    <div className="grid grid-cols-2 gap-8">
      {groups.map((g) => (
        <div key={g.title}>
          <p className="mb-3 font-semibold text-ink-900">{g.title}</p>
          <ul className="space-y-1.5 sm:space-y-2.5">
            {g.links.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="transition-colors hover:text-ink-900">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-line bg-paper text-ink-600">
      <div className="wrap grid gap-6 py-8 sm:gap-10 sm:py-14 lg:grid-cols-[1.2fr_2fr]">
        <div>
          <Link href="/" className="inline-flex items-center gap-2 text-ink-900">
            <Logo />
            <span className="font-display text-[1.2rem]">{BRAND}</span>
          </Link>
          <p className="mt-3 max-w-xs text-sm leading-relaxed max-sm:hidden">Get to know property operators and the evidence behind their record. Every one shown is fictional.</p>
        </div>
        <nav aria-label="Footer" className="grid gap-6 text-sm md:grid-cols-2 md:gap-8">
          <FooterLinks groups={FOOTER_NAV.slice(0, 2)} />
          <PhoneFold label="Guides, checks and policies">
            <FooterLinks groups={FOOTER_NAV.slice(2)} />
          </PhoneFold>
        </nav>
      </div>
      <div className="wrap">
        <div className="space-y-4 border-t border-line py-6 text-xs sm:py-8 leading-relaxed">
          <Disclaimer />
          <p>Property photographs are from Unsplash. The portraits are computer-generated and show nobody real.</p>
        </div>
      </div>
    </footer>
  );
}
