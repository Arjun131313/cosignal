import type { Metadata } from "next";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { Bullets, InfoSection, OnThisPage } from "@/components/info-page";
import { LiveVersusDemo } from "@/components/proposition";

export const metadata: Metadata = {
  title: "Trust Centre",
  description: "What we check, what we do not, how figures are labelled and how your information is kept private.",
};

const SECTIONS = [
  { id: "demonstration", label: "Demonstration" },
  { id: "money", label: "Money" },
  { id: "evidence", label: "Evidence" },
  { id: "checks", label: "Checks" },
  { id: "privacy", label: "Privacy" },
  { id: "security", label: "Security" },
  { id: "safeguards", label: "Safeguards" },
  { id: "disputes", label: "Disputes" },
] as const;

export default function TrustPage() {
  return (
    <PublicPage>
      <PublicHero title="Trust Centre" eyebrow="How we keep the record honest">
        <p>What is live, what is a demonstration, and what every badge and figure does and does not mean.</p>
      </PublicHero>
      <div className="wrap pb-16">
        <OnThisPage items={SECTIONS} />
        <InfoSection id="demonstration" title="Demonstration and regulation">
          <p>
            Introducing investors to property borrowers can be a regulated activity in the UK. Until a specialist solicitor has advised in writing,
            every operator, development and figure in the marketplace is fictional and introductions are switched off for real users.
          </p>
          <LiveVersusDemo />
        </InfoSection>
        <InfoSection id="money" title="We never hold or move money">
          <Bullets
            items={[
              "Money goes directly between investor and operator, under agreements their own solicitors prepare.",
              "We do not set, show or recommend interest rates, and we do not collect repayments.",
              "You could lose some or all of the money you lend. A good record does not mean future loans will be repaid.",
            ]}
          />
        </InfoSection>
        <InfoSection id="evidence" title="Three kinds of evidence, never blended">
          <Bullets
            items={[
              "Self-reported: entered by the operator only, or the two sides recorded different terms or have not both confirmed the funds were transferred, or under staff review.",
              "Confirmed by both: the investor joined the record, recorded the same terms, and both sides confirmed the funds were transferred.",
              "Independently verified: confirmed by both, and staff checked a supporting document. This is not an audit.",
            ]}
          />
        </InfoSection>
        <InfoSection id="checks" title="What our checks mean">
          <p>
            Each check shows what was checked, when, from where, and its limits. Identity confirms who someone is, not their finances. Companies House
            data is registry data, and small company accounts are not audited. None of our checks is a credit check or a guarantee.
          </p>
          <p>
            Proof of funds is planned for investors before any live introduction, through a specialist provider, subject to legal and privacy
            assessment. In the demonstration it is simulated.
          </p>
        </InfoSection>
        <InfoSection id="privacy" title="Privacy">
          <Bullets
            items={[
              "Operators never see investor documents, balances or account details: only that a check passed.",
              "Investors appear on profiles under labels such as Investor A, never by name.",
              "The app gives our staff no screen for reading your messages.",
            ]}
          />
        </InfoSection>
        <InfoSection id="security" title="Security">
          <Bullets
            items={[
              "Two-step sign-in is required for operators and staff, and optional for investors.",
              "Significant actions are written to an audit log that cannot be edited.",
              "Each member can only read records they are party to.",
            ]}
          />
        </InfoSection>
        <InfoSection id="safeguards" title="Safeguards against made-up records">
          <p>
            Some loans are picked for a routine staff review, for example when the two sides may be connected or a repayment is unusually fast. While a
            review is open, the loan counts only as self-reported. Members see that a review happened, never which check prompted it.
          </p>
        </InfoSection>
        <InfoSection id="disputes" title="Disputes and complaints">
          <p>
            If the two sides disagree about a milestone it shows as disputed, and stays on the record even once settled. Members can send us a
            complaint from the Contact page. We do not have published response times yet.
          </p>
        </InfoSection>
      </div>
    </PublicPage>
  );
}
