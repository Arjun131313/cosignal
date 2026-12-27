import type { Metadata } from "next";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { Bullets, InfoSection, OnThisPage } from "@/components/info-page";
import { CheckLists, Questions } from "@/components/checks";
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
  { id: "questions", label: "Questions" },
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
              "We do not set or recommend interest rates, or show yours to anyone but the two sides and our staff, and we do not collect repayments.",
              "You could lose some or all of the money you lend. A good record does not mean future loans will be repaid.",
            ]}
          />
        </InfoSection>
        <InfoSection id="evidence" title="How we know each figure">
          <Bullets
            items={[
              "Self-reported: entered by the operator only, or the two sides recorded different terms or have not both confirmed the funds were transferred, or under staff review.",
              "Confirmed by both: the investor joined the record, recorded the same terms, and both sides confirmed the funds were transferred.",
              "Independently verified: confirmed by both, and staff checked a supporting document. This is not an audit. It appears only in the demonstration: we do not check loan documents yet.",
              "Under review: staff are looking at it. Until they finish, it counts only as self-reported.",
              "Disputed: the two sides say different things. Both accounts are shown, and that step does not count as confirmed.",
              "Out of date: a check that was true on the day, such as a company search, but is now old. The date is always shown so you can judge.",
              "No evidence: nobody has supplied any. We say so rather than leave a gap.",
            ]}
          />
        </InfoSection>
        <InfoSection id="checks" title="What our checks mean">
          <p>
            Each check shows what was checked, when, from where, and its limits. The check built so far reads an operator&rsquo;s Companies House
            record, and it has been tested with fictional companies. Companies House data is registry data, and small company accounts are not audited. To show they run the company, an operator can enter a code that we post to its registered office. That shows they received our letter, not who they are or what they own.
            Checks on identity, business and past projects are built but not open yet. Repayment document and reference checks are planned. All of them are simulated in the demonstration. None of our checks is a credit check or a guarantee.
          </p>
          <p>
            Proof of funds will be compulsory for investors before any live introduction, on a video call or through a specialist provider. That check is built but not open yet, and depends on legal and privacy assessment. In the demonstration it is simulated.
          </p>
          <p>Nobody can pay for a better result.</p>
          <div className="pt-4">
            <CheckLists />
          </div>
        </InfoSection>
        <InfoSection id="privacy" title="Privacy">
          <Bullets
            items={[
              "Operators never see investor documents, balances or account details. Identity checks do not run yet. When they do, operators will see only that a check passed.",
              "Investors appear on profiles under labels such as Investor A, never by name.",
              "The app gives our staff no screen for reading members' private messages. They see one only if somebody in the conversation reports it, and they read what you send to us.",
            ]}
          />
        </InfoSection>
        <InfoSection id="security" title="Security">
          <Bullets
            items={[
              "Two-step sign-in is required for operators and staff, and optional for investors.",
              "Significant actions are written to an audit log that cannot be edited.",
              "Another member can read a loan record or private messages only if they are on them. Members can also read operator profiles, and a track record an operator has shared with them by link.",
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
            If the two sides disagree about a step it shows as disputed, and stays on the record even once settled. Members can send us a
            complaint from Help and complaints in their account. Our staff can open the loan record to help, which is logged, but cannot change it and do
            not decide who is right. We do not have published response times yet.
          </p>
        </InfoSection>
        <InfoSection id="questions" title="Common questions">
          <Questions />
        </InfoSection>
      </div>
    </PublicPage>
  );
}
