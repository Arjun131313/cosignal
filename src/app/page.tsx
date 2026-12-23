import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/env";
import { DEVELOPMENTS } from "@/lib/marketplace";
import { PROPOSITION } from "@/lib/proposition";
import { TRY_DEMO } from "@/lib/site-nav";
import { JourneySteps } from "@/components/proposition";
import { DevelopmentCard } from "@/components/market/cards";
import { Photo } from "@/components/market/primitives";
import { TryStep } from "@/components/market/try-step";
import { PublicPage } from "@/components/site-chrome";
import { SetupNotice } from "@/components/setup-notice";
import { RequestInvitationLink } from "@/components/request-invitation-link";
import { buttonClass } from "@/components/ui";
import { DiscoveryWaitlistForm } from "./discover/forms";

const SIDES = [
  { href: "/for-lenders", title: "I lend money", text: "I want to check who I am lending to." },
  { href: "/for-operators", title: "I run property projects", text: "I want to show lenders my record." },
];

const TEXT_LINK = "font-medium text-ink-900 underline decoration-ink-300 underline-offset-4 hover:decoration-ink-900";

export default function Home() {
  const shown = DEVELOPMENTS.filter((d) => d.status !== "Completed").slice(0, 3);
  return (
    <PublicPage>
      <section className="wrap grid gap-10 pb-12 pt-9 sm:pt-14 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:gap-16 lg:pb-24 lg:pt-20">
        <div>
          <h1 className="font-display text-[2.4rem] leading-[1.03] text-ink-900 sm:text-[3.4rem]">{PROPOSITION.headline}</h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-600">{PROPOSITION.lede}</p>
          <h2 className="mt-8 font-semibold text-ink-900">Which are you?</h2>
          <ul className="mt-3 grid max-w-xl gap-3 sm:grid-cols-2">
            {SIDES.map((s) => (
              <li key={s.href} className="group relative rounded-xl bg-white p-4 ring-1 ring-inset ring-ink-300 transition hover:ring-2 hover:ring-ink-900">
                <Link href={s.href} className="flex items-center justify-between gap-3 text-lg font-semibold text-ink-900 after:absolute after:inset-0">
                  {s.title}
                  <ArrowRight size={18} aria-hidden="true" className="shrink-0 transition-transform group-hover:translate-x-0.5" />
                </Link>
                <p className="mt-0.5 text-ink-600">{s.text}</p>
              </li>
            ))}
          </ul>
        </div>
        <div className="relative">
          <div className="aspect-[4/3] overflow-hidden rounded-[var(--radius-card)] bg-paper-2 max-sm:aspect-[16/9] lg:aspect-[5/5]">
            <Photo stem="hero-roofs" alt="" size="lg" priority sizes="(min-width: 1024px) 45vw, 100vw" />
          </div>
          <div className="relative mx-3 -mt-14 sm:mx-8 sm:-mt-24 lg:absolute lg:inset-x-8 lg:bottom-8 lg:mx-0 lg:mt-0">
            <TryStep />
          </div>
        </div>
      </section>

      {!isSupabaseConfigured() && (
        <div className="wrap pb-8">
          <SetupNotice />
        </div>
      )}

      <section id="how" aria-labelledby="h-how" className="border-y border-line bg-paper py-12 lg:py-20">
        <div className="wrap">
          <h2 id="h-how" className="mb-8 font-display text-[1.9rem] leading-[1.08] text-ink-900 sm:text-[2.4rem]">
            How it works
          </h2>
          <JourneySteps />
        </div>
      </section>

      <section aria-labelledby="h-look" className="wrap py-12 lg:py-20">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="h-look" className="font-display text-[1.9rem] leading-[1.08] text-ink-900 sm:text-[2.4rem]">
              See some projects
            </h2>
            <p className="mt-2 text-lg text-ink-600">All made up, so you can look around freely.</p>
          </div>
          <Link href="/marketplace" className={buttonClass("secondary", "lg")}>
            Open the marketplace
          </Link>
        </div>
        <ul className="grid gap-5 md:grid-cols-3">
          {shown.map((d, i) => (
            <li key={d.slug} className={i > 0 ? "max-md:hidden" : undefined}>
              <DevelopmentCard d={d} />
            </li>
          ))}
        </ul>
      </section>

      <section id="pilot" aria-labelledby="h-today" className="bg-night text-white">
        <div className="wrap grid gap-8 py-12 lg:grid-cols-[1.3fr_1fr] lg:items-center lg:gap-16 lg:py-20">
          <div>
            <h2 id="h-today" className="font-display text-[1.9rem] leading-[1.08] sm:text-[2.4rem]">
              What you can do today
            </h2>
            <p className="mt-4 max-w-xl text-lg leading-relaxed text-white/85">
              Try everything with made-up people, no account needed. With an invitation, you can also record real loans you have already agreed. We do not introduce people to each other yet: that waits for a
              solicitor&rsquo;s written advice.
            </p>
            <Link href={TRY_DEMO.href} className="mt-7 inline-flex h-12 items-center rounded-lg bg-white px-6 font-semibold text-ink-900 transition-colors hover:bg-ink-100">
              {TRY_DEMO.label}
            </Link>
          </div>
          <div className="rounded-xl bg-white p-6 text-ink-900 sm:p-7">
            <p className="text-lg font-semibold">Free for investors. £40 a month for the first 50 operators.</p>
            <p className="mt-1.5 text-ink-600">
              No commission.{" "}
              <Link href="/pricing" className={TEXT_LINK}>
                See pricing
              </Link>
            </p>
            <div className="mt-5 border-t border-line pt-4">
              <RequestInvitationLink closed={<DiscoveryWaitlistForm />} />
            </div>
          </div>
        </div>
      </section>

      <p className="wrap py-8 text-ink-600">
        Questions? Read{" "}
        <Link href="/trust#checks" className={TEXT_LINK}>
          what we check, and what each check doesn&rsquo;t tell you
        </Link>
        , or the{" "}
        <Link href="/trust#questions" className={TEXT_LINK}>
          common questions
        </Link>
        .
      </p>
    </PublicPage>
  );
}
