import type { Metadata } from "next";
import Link from "next/link";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { Bullets, InfoSection } from "@/components/info-page";

export const metadata: Metadata = {
  title: "Complaints",
  description: "How to complain about us, or about another member, and what happens next.",
};

const link = "font-semibold text-ink-900 underline underline-offset-2";

export default function ComplaintsPage() {
  return (
    <PublicPage>
      <PublicHero title="Complaints">
        <p>Tell us when we get something wrong, or when a member does.</p>
      </PublicHero>
      <div className="wrap pb-16">
        <InfoSection id="how" title="How to complain">
          <p>Members: open Help in your account and choose a complaint. Anyone else: use the <Link href="/contact" className={link}>contact form</Link> and choose A complaint. It opens to visitors once our privacy notice is published.</p>
          <p>Say what happened, when, and what you would like us to do. Members can follow their complaint in Help, and the contact form gives you a reference. Do not include bank details or identity documents.</p>
        </InfoSection>
        <InfoSection id="next" title="What happens next">
          <Bullets
            items={[
              "A person reads it. If it is about a member of our staff, somebody else deals with it where we can.",
              "We may open a loan record to understand what happened. That is logged.",
              "We write back with what we found and what we will do.",
            ]}
          />
        </InfoSection>
        <InfoSection id="cannot" title="What we cannot do">
          <Bullets
            items={[
              "Decide who is right about a loan, or make someone pay.",
              "Take a delay, default or dispute off a record because it is unwelcome. If a fact is wrong, we can look into it.",
              "Give legal or financial advice.",
            ]}
          />
        </InfoSection>
        <InfoSection id="elsewhere" title="Going elsewhere">
          <p>We are not a lender or an investment firm, so the Financial Ombudsman Service is unlikely to be able to help with a complaint about us. For a complaint about how we use your information, you can go to the Information Commissioner&rsquo;s Office at any time. We will acknowledge a complaint about your personal information within 30 days, and tell you the outcome as soon as we can.</p>
          <p>We have not set response times for other complaints yet. We will before we open to the public.</p>
        </InfoSection>
      </div>
    </PublicPage>
  );
}
