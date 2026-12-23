import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { Photo } from "@/components/market/primitives";

export const metadata: Metadata = {
  title: "Try the demo",
  description: "Look around as a made-up investor or a made-up property operator. No account needed.",
};

const SIDES = [
  { href: "/demo/investor", photo: "living-window", title: "Try it as an investor", text: "You are Sam, who has lent to a few property projects. Two steps are waiting for you to confirm." },
  { href: "/demo/operator", photo: "reno-scaffold", title: "Try it as an operator", text: "You run Fernhollow Homes, a small developer. See your projects, your lenders and what is due next." },
];

const ONE_THING = [
  { href: "/demo/loan", title: "One loan, both sides", text: "Confirm or dispute a step and see what happens." },
  { href: "/sample-profile", title: "A track record", text: "What a lender sees when an operator shares theirs." },
  { href: "/demo/introductions", title: "An introduction", text: "How an investor and an operator would meet." },
  { href: "/demo/list", title: "Listing a project", text: "Fill in the costs and see the page investors would see." },
  { href: "/marketplace/investors", title: "Investor profiles", text: "What made-up investors are looking for." },
  { href: "/demo/join", title: "Joining, with checks", text: "Simulated company checks, and the identity checks we plan to add." },
  { href: "/demo/admin", title: "What our staff do", text: "How listings, reports and disputes are handled." },
];

export default function DemoPage() {
  return (
    <PublicPage>
      <PublicHero title="Look around, no account needed">
        <p>Everyone in the demo is made up, and nothing you press reaches a real person. Pick a side to start.</p>
      </PublicHero>
      <section aria-label="Pick a side" className="wrap pb-14">
        <ul className="grid gap-5 md:grid-cols-2">
          {SIDES.map((s) => (
            <li key={s.href} className="lift group relative overflow-hidden rounded-xl border border-line bg-white">
              <div className="aspect-[16/7] overflow-hidden bg-paper-2 max-sm:hidden">
                <Photo stem={s.photo} alt="" size="lg" sizes="(min-width: 768px) 50vw, 100vw" />
              </div>
              <div className="p-5 sm:p-7">
                <h2 className="font-display text-2xl text-ink-900">
                  <Link href={s.href} className="flex items-center justify-between gap-3 after:absolute after:inset-0">
                    {s.title}
                    <ArrowRight size={20} aria-hidden="true" className="shrink-0 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </h2>
                <p className="mt-2 text-ink-600">{s.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="h-one" className="wrap pb-16">
        <h2 id="h-one" className="font-display text-2xl text-ink-900">
          Or try just one thing
        </h2>
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {ONE_THING.map((t) => (
            <li key={t.href} className="group relative flex items-center justify-between gap-6 py-4">
              <div className="grid gap-x-8 gap-y-0.5 sm:grid-cols-[15rem_1fr] sm:items-baseline">
                <Link href={t.href} className="font-semibold text-ink-900 underline-offset-4 after:absolute after:inset-0 group-hover:underline">
                  {t.title}
                </Link>
                <p className="text-ink-600">{t.text}</p>
              </div>
              <ArrowRight size={18} aria-hidden="true" className="shrink-0 text-ink-400" />
            </li>
          ))}
        </ul>
      </section>
    </PublicPage>
  );
}
