import type { Metadata } from "next";
import Link from "next/link";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { InfoSection } from "@/components/info-page";
import { LiveVersusDemo } from "@/components/proposition";
import { buttonClass } from "@/components/ui";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = {
  title: "About",
  description: "A private network for investors and property operators, being built so that both sides are checked first and both confirm the record. We never hold or move money.",
};

export default function AboutPage() {
  return (
    <PublicPage>
      <PublicHero title={`About ${BRAND}`}>
        <p>
          Good property operators need private investors, and investors need a way to tell who has done what they said. {BRAND} is being built to bring the two together: people who have been checked, records you can
          question, and introductions you choose.
        </p>
      </PublicHero>
      <div className="wrap pb-16">
        <InfoSection id="why" title="Why we are building it">
          <p>
            Most private property loans start with a recommendation or a post on social media. The investor sees a good story and a few photos. The operator tells the same story to each person, and has no way to
            prove the loans they repaid.
          </p>
          <p>We think both sides deserve better evidence: what was borrowed, what was repaid, what ran late, and who confirmed it.</p>
        </InfoSection>
        <InfoSection id="principles" title="What we will not change">
          <p>Both sides will be checked before they can find each other. An account, an invitation or a payment never counts as approval.</p>
          <p>
            On a loan both sides have joined, a missed due date, a reported delay or a dispute stays on the record. Neither side can delete or hide it, and paying us more does not change what a record says. Each figure
            says whether the operator typed it in or both sides confirmed it.
          </p>
          <p>You agree the loan and pay each other directly. We never hold or move money, take a share of a loan, or tell anyone who to lend to.</p>
        </InfoSection>
        <InfoSection id="stage" title="Where we are">
          <p>This is a test version. Finding people is a demonstration with made-up operators until a specialist solicitor has advised in writing how it can be offered.</p>
          <LiveVersusDemo />
          <p className="font-semibold text-ink-900">Capital at risk</p>
        </InfoSection>
        <InfoSection id="who" title="Who runs it">
          <p>We have not published the name and address of the business yet. We will do that before accounts open to the public, so please treat this site as a test until then.</p>
          <p>The one exception is our email list. When it is open, joining it is real, and before you join you can read <Link href="/early-access/privacy" className="underline">who is answerable for your address and how to reach them</Link>.</p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link href="/verification" className={buttonClass("secondary")}>
              What we check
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
