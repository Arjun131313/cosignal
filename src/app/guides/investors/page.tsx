import type { Metadata } from "next";
import Link from "next/link";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { Bullets, InfoSection } from "@/components/info-page";

export const metadata: Metadata = {
  title: "Investor guide",
  description: "Questions to ask and things to check before you lend to a property project. General information, not advice.",
};

const link = "font-semibold text-ink-900 underline underline-offset-2";

export default function GuidesInvestorsPage() {
  return (
    <PublicPage>
      <PublicHero title="Investor guide">
        <p>What to look at before you lend to a property project. This is general information, not advice. You could lose everything you lend. Private property loans are not covered by the Financial Services Compensation Scheme.</p>
      </PublicHero>
      <div className="wrap pb-16">
        <InfoSection id="person" title="The person and the business">
          <Bullets
            items={[
              "Is the company borrowing the one whose record you read? Check the name and number on Companies House yourself.",
              "Who else has a charge over the property or the company, and who is paid first?",
              "Ask for lenders you can speak to, including one whose loan ran late.",
              "Ask what they have borrowed that is not on their record here.",
            ]}
          />
        </InfoSection>
        <InfoSection id="record" title="Reading a track record">
          <Bullets
            items={[
              "Look at how many loans the figure covers. Two out of two is not the same as 30 out of 32.",
              "Count only what the other side confirmed. Treat the rest as the operator\u2019s own account.",
              "A late repayment with a clear explanation can tell you more than a short, clean record.",
              "Past projects are self-reported and we do not check the profit.",
            ]}
          />
        </InfoSection>
        <InfoSection id="project" title="The project">
          <Bullets
            items={[
              "Get your own valuation, and ask what the property is worth today as well as when finished.",
              "Who has priced the work, and how much is set aside for overruns?",
              "Is planning permission in place, and are its conditions met?",
              "Is it insured during the work, and are you named on the policy?",
            ]}
          />
        </InfoSection>
        <InfoSection id="exit" title="How you get your money back">
          <Bullets
            items={[
              "If the plan is to refinance, would the rent support the new loan? A high value does not help if the rent is too low.",
              "If the plan is to sell, what happens if it takes six months longer or sells for 20% less?",
              "What can you do if the money is not back on the due date, and what would that cost?",
            ]}
          />
        </InfoSection>
        <InfoSection id="money" title="Sending money safely">
          <Bullets
            items={[
              "Use your own solicitor, not the operator\u2019s.",
              "Confirm bank details by phone, on a number you already had. We will never send you bank details.",
              "Do not lend money you may need, and think about how much sits with one person or in one place.",
            ]}
          />
        </InfoSection>
        <InfoSection id="tools" title="Try it with made-up projects">
          <p>Each project in the demonstration has a calculator that lowers the value, adds delay or raises costs. <Link href="/marketplace/developments/sneinton-seven-bed-hmo#financials" className={link}>Try one</Link> or <Link href="/risks" className={link}>read the main risks</Link>.</p>
        </InfoSection>
      </div>
    </PublicPage>
  );
}
