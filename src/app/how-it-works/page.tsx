import type { Metadata } from "next";
import Link from "next/link";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { InfoSection } from "@/components/info-page";
import { LiveVersusDemo, Rows } from "@/components/proposition";
import { JOURNEY } from "@/lib/proposition";

export const metadata: Metadata = {
  title: "How it works",
  description: "How investors and property operators are checked, meet, and keep a record of a loan. Finding each other is a demonstration today.",
};

const link = "font-semibold text-ink-900 underline underline-offset-2";

export default function HowItWorksPage() {
  return (
    <PublicPage>
      <PublicHero title="How it works">
        <p>Investors lend. Operators buy, build or refurbish. We help them find each other and check the evidence, then keep a record both sides confirm. We never hold or move money.</p>
      </PublicHero>
      <div className="wrap pb-16">
        <InfoSection id="today" title="What is open now">
          <LiveVersusDemo />
        </InfoSection>
        <InfoSection id="checked" title="Before you meet anyone">
          <p>Investors will be checked and approved before they can see any real operator, and operators before anyone can find them. That includes proof of funds for investors. Opening an account or accepting an invitation is not approval, and nobody can pay for it.</p>
          <p><Link href="/verification" className={link}>See each check and what it does not tell you</Link></p>
        </InfoSection>
        <InfoSection id="meet" title="Finding the right person">
          <p>Investors will look through operators and projects, compare their records, and ask for an introduction. The operator sees why you asked and decides. Your name is hidden from an operator until an introduction is accepted.</p>
          <p>You then talk, share documents about the property and do your own checks. We do not recommend anyone, and a match with your preferences is not advice.</p>
          <p>You can try all of this now with made-up people. Real introductions wait for written advice from a specialist solicitor.</p>
        </InfoSection>
        <InfoSection id="loan" title="Once you have agreed a loan">
          <Rows items={JOURNEY} />
        </InfoSection>
      </div>
    </PublicPage>
  );
}
