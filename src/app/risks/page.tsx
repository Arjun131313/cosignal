import type { Metadata } from "next";
import Link from "next/link";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { Bullets, InfoSection } from "@/components/info-page";

export const metadata: Metadata = {
  title: "Risks",
  description: "The main ways to lose money on a private property loan. Read this before you lend.",
};

const link = "font-semibold text-ink-900 underline underline-offset-2";

export default function RisksPage() {
  return (
    <PublicPage>
      <PublicHero title="The risks of lending">
        <p>You could lose everything you lend. Private property loans are not covered by the Financial Services Compensation Scheme. Read this before you lend, and take your own legal and financial advice.</p>
      </PublicHero>
      <div className="wrap pb-16">
        <InfoSection id="borrower" title="The borrower may not repay">
          <p>Projects fail, companies become insolvent and people run out of money. You may get back less than you lent, or nothing. A good record does not mean the next loan will be repaid.</p>
        </InfoSection>
        <InfoSection id="late" title="You may be repaid late">
          <p>Building work overruns, sales fall through and refinancing takes longer than planned. You usually cannot get your money out early.</p>
        </InfoSection>
        <InfoSection id="security" title="A charge does not make you whole">
          <p>If you have a charge over the property, a sale may still raise too little, especially if another lender is paid first. Enforcing it takes time and costs money. A personal guarantee is worth only what the person owns.</p>
        </InfoSection>
        <InfoSection id="value" title="Property values and rents fall">
          <p>A finished value is an estimate. If prices, rents or lending rules change, the plan to refinance or sell may not work.</p>
        </InfoSection>
        <InfoSection id="spread" title="Too much in one place">
          <p>One loan, one operator or one town can go wrong together. Think about how much of your savings that covers.</p>
        </InfoSection>
        <InfoSection id="records" title="What our records do not tell you">
          <Bullets
            items={[
              "A record covers only the loans entered here. The operator may have others.",
              "Two people can agree to record something false. Our safeguards make that harder, not impossible.",
              "Our checks are true on the day they were done. They are not a credit check, an audit or a guarantee.",
            ]}
          />
        </InfoSection>
        <InfoSection id="interest" title="Interest is not guaranteed">
          <p>Interest in a loan agreement depends on the borrower paying it. We do not show, set or recommend rates.</p>
        </InfoSection>
        <InfoSection id="worried" title="If something feels wrong">
          <p>Do not send money because you feel hurried. Check whether a firm is authorised on the Financial Conduct Authority&rsquo;s register. If you think it is a scam, tell your bank at once, then <Link href="/contact" className={link}>tell us</Link>.</p>
        </InfoSection>
      </div>
    </PublicPage>
  );
}
