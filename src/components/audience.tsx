import Link from "next/link";
import { ArrowUpRight, type LucideIcon } from "lucide-react";
import { Photo } from "./market/primitives";
import { TwoKeys } from "./two-keys";
import { buttonClass } from "./ui";
import { BETA_NOTE } from "@/lib/proposition";

type Action = { href: string; label: string };

/** Opening for the investor and operator pages: the promise beside a photo with one piece of the product on it. */
export function AudienceHero({ title, children, primary, secondary, photo, proof }: { title: string; children: React.ReactNode; primary: Action; secondary: Action; photo: string; proof: React.ReactNode }) {
  return (
    <section className="wrap grid gap-10 pb-16 pt-10 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:gap-16 lg:pb-24 lg:pt-16">
      <div>
        <h1 className="font-display text-[2.4rem] leading-[1.03] text-ink-900 sm:text-[3.4rem]">{title}</h1>
        <div className="mt-6 max-w-[34rem] text-lg leading-relaxed text-ink-600">{children}</div>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href={primary.href} className={buttonClass("primary", "lg")}>
            {primary.label}
          </Link>
          <Link href={secondary.href} className={buttonClass("secondary", "lg")}>
            {secondary.label}
          </Link>
        </div>
        <p className="mt-4 text-sm text-ink-600">{BETA_NOTE}</p>
      </div>
      <div className="relative">
        <div className="aspect-[4/3] overflow-hidden rounded-[var(--radius-card)] bg-paper-2 lg:aspect-[5/5]">
          <Photo stem={photo} alt="" size="lg" priority sizes="(min-width: 1024px) 45vw, 100vw" />
        </div>
        <div className="relative mx-4 -mt-16 rounded-xl border border-line bg-white p-5 shadow-[var(--shadow-lift)] sm:mx-8 sm:p-6 lg:absolute lg:inset-x-8 lg:bottom-8 lg:mx-0 lg:mt-0">{proof}</div>
      </div>
    </section>
  );
}

/** One milestone from the fictional loan book, with each side's key. */
export function MilestoneProof({ title, loan, op, inv, status }: { title: string; loan: string; op: string; inv: string | null; status: string }) {
  return (
    <div>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-semibold text-ink-900">{title}</p>
          <p className="mt-0.5 text-sm text-ink-600">{loan}</p>
        </div>
        <TwoKeys op inv={inv !== null} size="lg" />
      </div>
      <dl className="mt-4 grid gap-2 border-t border-line pt-4 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-ink-600">Operator</dt>
          <dd className="text-right font-medium text-ink-900">{op}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-ink-600">Investor</dt>
          <dd className="text-right font-medium text-ink-900">{inv ?? "Not confirmed yet"}</dd>
        </div>
      </dl>
      <p className="mt-4 text-sm text-ink-600">{status}</p>
    </div>
  );
}

/** Large linked rows into the demonstration. */
export function DemoLinks({ items }: { items: { href: string; title: string; text: string }[] }) {
  return (
    <ul className="grid gap-px overflow-hidden rounded-[var(--radius-card)] border border-line bg-line sm:grid-cols-2">
      {items.map((i) => (
        <li key={i.href} className="group relative bg-white p-6 transition-colors hover:bg-paper">
          <Link href={i.href} className="flex items-center justify-between gap-4 font-semibold text-ink-900 after:absolute after:inset-0">
            {i.title}
            <ArrowUpRight size={18} aria-hidden="true" className="shrink-0 text-ink-400 transition-colors group-hover:text-ink-900" />
          </Link>
          <p className="mt-1.5 max-w-[34rem] text-ink-600">{i.text}</p>
        </li>
      ))}
    </ul>
  );
}

export function PointList({ items }: { items: { icon: LucideIcon; t: string; d: string }[] }) {
  return (
    <ul className="grid gap-x-14 gap-y-10 md:grid-cols-2">
      {items.map((b) => (
        <li key={b.t} className="border-t border-line pt-6">
          <b.icon size={22} aria-hidden="true" className="text-ink-900" />
          <h3 className="font-display mt-4 text-xl text-ink-900">{b.t}</h3>
          <p className="mt-2 max-w-[34rem] leading-relaxed text-ink-600">{b.d}</p>
        </li>
      ))}
    </ul>
  );
}

export function PageH2({ id, children, sub }: { id: string; children: React.ReactNode; sub?: string }) {
  return (
    <div className="mb-10 max-w-2xl">
      <h2 id={id} className="font-display text-[1.9rem] leading-[1.08] text-ink-900 sm:text-[2.4rem]">
        {children}
      </h2>
      {sub && <p className="mt-3 text-lg leading-relaxed text-ink-600">{sub}</p>}
    </div>
  );
}
