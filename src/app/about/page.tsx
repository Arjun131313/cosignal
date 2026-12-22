import type { Metadata } from "next";
import Link from "next/link";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { Bullets, InfoSection } from "@/components/info-page";
import { JourneySteps } from "@/components/proposition";
import { buttonClass } from "@/components/ui";
import { BRAND } from "@/lib/brand";
import { PROPOSITION } from "@/lib/proposition";

export const metadata: Metadata = {
  title: "About",
  description: "Why we built a place to record private property loans, how it works and what we stand by. We never hold or move money.",
};

const PRINCIPLES = [
  "We record, we never execute: no holding or moving money, no setting rates, no signing agreements.",
  "Two keys: a milestone counts only when both sides confirm it. Disagreements show as disputed.",
  "Bad news stays: no member can delete or hide a delay, a default or a dispute.",
  "Every figure says where it came from: self-reported, confirmed by both sides or, once we check documents, independently verified.",
  "No commission, no completion fees, and nobody can pay to improve their record.",
] as const;

export default function AboutPage() {
  return (
    <PublicPage>
      <PublicHero title={`About ${BRAND}`} eyebrow={PROPOSITION.eyebrow}>
        <p>{PROPOSITION.lede}</p>
      </PublicHero>
      <div className="wrap pb-16">
        <section id="how" aria-labelledby="h-how" className="mb-12 border-t border-line pt-10">
          <h2 id="h-how" className="font-display mb-8 text-[1.45rem] leading-tight text-ink-900">
            How it works
          </h2>
          <JourneySteps />
        </section>
        <InfoSection id="principles" title="What we stand by">
          <Bullets items={PRINCIPLES} />
        </InfoSection>
        <InfoSection id="stage" title="Where we are">
          <p>
            The marketplace is a demonstration with fictional data. Loan records, two-key milestones, messages and repayment tracking already work for
            loans members agree privately. Introductions stay off until we have written specialist regulatory advice.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link href="/trust" className={buttonClass("secondary")}>
              Trust Centre
            </Link>
            <Link href="/contact" className={buttonClass("primary")}>
              Contact us
            </Link>
          </div>
        </InfoSection>
      </div>
    </PublicPage>
  );
}
