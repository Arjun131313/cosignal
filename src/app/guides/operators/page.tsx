import type { Metadata } from "next";
import Link from "next/link";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { Bullets, InfoSection } from "@/components/info-page";

export const metadata: Metadata = {
  title: "Operator guide",
  description: "How to set up your business, record past and current loans, and keep lenders informed.",
};

const link = "font-semibold text-ink-900 underline underline-offset-2";

export default function GuidesOperatorsPage() {
  return (
    <PublicPage>
      <PublicHero title="Operator guide">
        <p>How to build a record that your lenders have confirmed. You can print it for a new lender today. Links open only for approved investors, and approval is not open yet.</p>
      </PublicHero>
      <div className="wrap pb-16">
        <InfoSection id="ready" title="What to have ready">
          <Bullets
            items={[
              "Your phone, for two-step sign-in.",
              "Your company number, or your trading name and address if you are a sole trader or partnership.",
              "For each loan: the amount, the date it was sent and the date it is due. Your lender will be asked to confirm them.",
            ]}
          />
        </InfoSection>
        <InfoSection id="record" title="Start with loans you already have">
          <p>Record a loan and send your lender the code. It counts as confirmed by both once they agree the terms and you both confirm the money was sent. Loans that ended before you joined can go under Past loans, where they are kept apart.</p>
          <p>Include the ones that went badly. Lenders ask about gaps, and a delay you explained is easier to discuss than one they find.</p>
        </InfoSection>
        <InfoSection id="updates" title="Keep lenders informed">
          <Bullets
            items={[
              "Post what was done, what it cost and what comes next, with photos.",
              "Say early when something slips. The first date stays on the record, and so does your explanation.",
              "One update on a property reaches every loan on it, and no lender is told about the others.",
            ]}
          />
        </InfoSection>
        <InfoSection id="found" title="When lenders can find you">
          <p>Finding people is a demonstration today. When it opens, you will need to be checked and approved first, and our staff will read each listing before it is published. That is not an assessment of the project.</p>
          <p>Leave out rates and returns. Terms are agreed privately. <Link href="/verification" className={link}>See what we check</Link>.</p>
        </InfoSection>
        <InfoSection id="rules" title="Before you ask anyone for money">
          <p>Advertising an investment in the UK can need approval from an authorised firm, wherever you do it. Take legal advice before you approach lenders. We do not give that advice.</p>
        </InfoSection>
      </div>
    </PublicPage>
  );
}
