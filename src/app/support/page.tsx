import type { Metadata } from "next";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { InfoSection } from "@/components/info-page";

export const metadata: Metadata = { title: "Support" };

const QUESTIONS = [
  { id: "sign-in", q: "I cannot sign in", a: "Use Forgot password on the sign-in page. If you lost the device for two-step sign-in, we will need to check who you are before resetting it. A monitored support address opens before the private beta." },
  { id: "two-step", q: "Why do operators need two-step sign-in?", a: "Operator accounts carry a public track record, so we protect them with a code from an authenticator app as well as a password." },
  { id: "record", q: "How do I record a loan?", a: "From your dashboard, create a loan record, enter the terms you agreed privately and send the invite code to the other side. It counts as confirmed by both once they join and record the same terms." },
  { id: "dispute", q: "The other side confirmed a step I disagree with", a: "Press Dispute on that milestone. It shows as disputed to both of you and stays on the record, so use messages to sort it out." },
  { id: "delete", q: "Can I delete my account?", a: "We keep shared loan history because the other side relies on it. How deletion works for members with loan records is being settled in our privacy assessment, and we will explain what we keep and why." },
  { id: "demo", q: "Can I contact an operator in the marketplace?", a: "Not yet. Everyone in the marketplace is fictional and introductions are switched off until we have specialist regulatory advice." },
] as const;

export default function SupportPage() {
  return (
    <PublicPage>
      <PublicHero title="Support" eyebrow="Help for members">
        <p>Quick answers to common questions. A monitored support address opens before the private beta.</p>
      </PublicHero>
      <div className="mx-auto max-w-6xl px-6 pb-16">
        {QUESTIONS.map((x) => (
          <InfoSection key={x.id} id={x.id} title={x.q}>
            <p>{x.a}</p>
          </InfoSection>
        ))}
      </div>
    </PublicPage>
  );
}
