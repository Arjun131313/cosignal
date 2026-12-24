"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Bell,
  Activity,
  Building2,
  Bug,
  CalendarDays,
  Wallet,
  CircleHelp,
  ClipboardList,
  Compass,
  Download,
  ExternalLink,
  FileText,
  Hammer,
  Handshake,
  History,
  House,
  LayoutDashboard,
  Landmark,
  LineChart,
  ListChecks,
  Mail,
  Menu,
  Send,
  Flag,
  Ticket,
  Trash2,
  Scale,
  Shield,
  ShieldAlert,
  SlidersHorizontal,
  UserRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { BRAND } from "@/lib/brand";
import { sectionTabs, type MemberSection } from "@/lib/app-menu";
import { TAB_LIST, tabClass } from "./tabs";
import { Logo, cx } from "./ui";

const ICONS = {
  dashboard: LayoutDashboard,
  start: ListChecks,
  preferences: SlidersHorizontal,
  loans: Landmark,
  pastLoans: History,
  repayments: CalendarDays,
  monthlyUpdates: Send,
  lending: Wallet,
  introductions: Handshake,
  notifications: Bell,
  listings: FileText,
  developments: Compass,
  trackRecord: LineChart,
  projects: Hammer,
  properties: House,
  questions: ClipboardList,
  company: Building2,
  profile: UserRound,
  security: Shield,
  data: Download,
  help: CircleHelp,
  messages: Mail,
  external: ExternalLink,
  reports: Flag,
  reviews: ShieldAlert,
  invites: Ticket,
  legal: Scale,
  problems: Bug,
  activity: Activity,
  retention: Trash2,
} satisfies Record<string, LucideIcon>;

export type AppNavItem = { href: string; label: string; icon: keyof typeof ICONS; badge?: string; /** Other pages that light up this link. */ also?: string[] };
export type AppNavGroup = { title?: string; items: AppNavItem[] };

function Brand() {
  return (
    <Link href="/app" className="flex items-center gap-2 text-ink-900">
      <Logo />
      <span className="font-display text-[1.2rem]">{BRAND}</span>
    </Link>
  );
}

/** Side menu for signed-in pages. On phones the same menu slides in from a button in the top bar. */
export function AppSidebar({ groups, footer }: { groups: AppNavGroup[]; footer?: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const nav = useRef<HTMLElement>(null);

  // Following a link closes the phone menu.
  const [seen, setSeen] = useState(pathname);
  if (seen !== pathname) {
    setSeen(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector<HTMLElement>("a, button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // On a short screen the menu scrolls by itself, so the page you are on is brought into view.
  useEffect(() => {
    const box = nav.current;
    const here = box?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!box || !here) return;
    const b = box.getBoundingClientRect();
    const h = here.getBoundingClientRect();
    if (h.top < b.top || h.bottom > b.bottom) box.scrollTop += h.top - b.top - b.height / 2;
  }, [pathname, open]);

  const under = (href: string) => (href === "/app" || href === "/admin" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));
  const active = (n: AppNavItem) => under(n.href) || Boolean(n.also?.some(under));

  return (
    <>
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-white/95 px-5 backdrop-blur lg:hidden print:hidden">
        <Brand />
        <button ref={button} type="button" aria-expanded={open} aria-controls="app-menu" onClick={() => setOpen((v) => !v)} className="-mr-2 inline-flex h-10 items-center gap-2 rounded-lg px-2 text-sm font-medium text-ink-800 hover:bg-paper-2">
          <Menu size={20} aria-hidden="true" /> Menu
        </button>
      </header>
      {open && <div className="fixed inset-0 z-40 bg-night/50 lg:hidden" onClick={() => setOpen(false)} aria-hidden="true" />}
      <aside
        ref={panel}
        id="app-menu"
        className={cx(
          "flex-col border-line bg-paper lg:sticky lg:top-0 lg:z-auto lg:flex lg:h-dvh lg:w-auto lg:border-r lg:shadow-none",
          open ? "fixed inset-y-0 left-0 z-50 flex w-[min(86vw,19rem)] shadow-[var(--shadow-lift)]" : "hidden",
        )}
      >
        <div className="flex h-16 shrink-0 items-center justify-between px-5">
          <Brand />
          <button type="button" aria-label="Close menu" onClick={() => setOpen(false)} className="-mr-2 rounded-lg p-2 hover:bg-ink-100 lg:hidden">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <nav ref={nav} aria-label="Account" className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-3 pb-4 pt-1 text-sm">
          {groups.map((g, i) => (
            <div key={g.title ?? i}>
              {g.title && <p className="mb-1 px-2.5 text-xs font-medium text-ink-600">{g.title}</p>}
              <ul className="space-y-0.5">
                {g.items.map((n) => {
                  const on = active(n);
                  const Icon = ICONS[n.icon];
                  return (
                    <li key={n.href}>
                      <Link
                        href={n.href}
                        aria-current={on ? "page" : undefined}
                        className={cx("flex items-center gap-2.5 rounded-lg px-2.5 py-2.5 transition-colors lg:py-[0.40625rem]", on ? "bg-white font-semibold text-ink-900 shadow-[var(--shadow-card)]" : "text-ink-700 hover:bg-ink-100 hover:text-ink-900")}
                      >
                        <Icon size={16} aria-hidden="true" className={on ? "text-ink-900" : "text-ink-500"} />
                        <span className="flex-1">{n.label}</span>
                        {n.badge && (
                          <span className="num rounded-md bg-ink-900 px-1.5 text-xs font-medium text-white">
                            {n.badge}
                            <span className="sr-only"> unread</span>
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
        {footer && <div className="shrink-0 border-t border-line p-4">{footer}</div>}
      </aside>
    </>
  );
}

/** The other pages in the same part of the site, as tabs above the page. */
export function SectionTabs({ sections }: { sections: Pick<MemberSection, "pages">[] }) {
  const pathname = usePathname();
  const pages = sectionTabs(sections, pathname);
  if (!pages) return null;
  return (
    <nav aria-label="In this section" className="mb-7 border-b border-line print:hidden">
      <ul className={TAB_LIST}>
        {pages.map((p) => (
          <li key={p.href} className="shrink-0">
            <Link href={p.href} aria-current={p.href === pathname ? "page" : undefined} className={tabClass(p.href === pathname)}>
              {p.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
