import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { PublicHero, PublicPage } from "@/components/site-chrome";

export const metadata: Metadata = {
  title: "Support",
  description: "Answers about recording a loan, confirming steps, two-step sign-in and what we do with your information.",
};

const QUESTIONS = [
  { id: "upload", q: "What do I need to upload after I sign up?", a: "Investors upload nothing. Operators upload nothing to get started, and can add photos to past projects and PDFs about a property to a listing. We do not ask for passports, bank statements or card details, so please do not send them. Getting started in your account lists each step and what you need for it." },
  { id: "sign-in", q: "I cannot sign in", a: "Use Forgot password on the sign-in page. If you lost the device for two-step sign-in, enter your email and password, choose \"Lost your phone?\" and use one of your backup codes. If you have no codes, write to us from the Contact page. We will need to check who you are before resetting it." },
  { id: "two-step", q: "Why do operators need two-step sign-in?", a: "Other members rely on what an operator's account shows, so we protect it with a code from an authenticator app as well as a password." },
  { id: "sole-trader", q: "I am a sole trader. Can I join as an operator?", a: "Yes. Choose Sole trader or Partnership on the Business page and give your trading name, business address and the year you started. Your profile says plainly that there is no Companies House record to check." },
  { id: "projects", q: "Can I show projects I finished before joining?", a: "You can add them now on the Past projects page, including any that went badly. Investors cannot see them while listings are switched off. They are always labelled self-reported and never counted with your loan track record. Once one is on your profile you can correct it but not delete it, unless you close your account." },
  { id: "record", q: "How do I record a loan?", a: "On Home, press Record a loan, enter the terms you agreed privately and send the invite code to the other side. It counts as confirmed by both once they join, record the same terms, and you both confirm the funds were transferred." },
  { id: "dispute", q: "The other side confirmed a step I disagree with", a: "Open the loan, find the step (it may be under finished steps) and open the line below it that lets you update or dispute it. Choose Dispute and say why. It shows as disputed to both of you and stays on the record, so use messages to sort it out. If you cannot agree, choose Ask our staff for help with this loan. We can explain the record, but we do not decide who is right." },
  { id: "delete", q: "Can I delete my account?", a: "Yes, from Your data in your account, where you can also download a copy of what we hold. Your profile and sign-in details are deleted. Some records are kept. Loan records you share with someone else stay, because they are their records too, and show \"Former member\" in place of your name. Your data lists everything we keep before you decide." },
  { id: "demo", q: "Can I contact an operator in the marketplace?", a: "Not yet. Everyone in the marketplace is fictional and introductions are switched off until we have specialist regulatory advice." },
] as const;

export default function SupportPage() {
  return (
    <PublicPage>
      <PublicHero title="Support" eyebrow="Help for members">
        <p>
          Quick answers to common questions. Members can also{" "}
          <Link href="/contact" className="font-semibold text-ink-900 underline underline-offset-2">
            write to us
          </Link>
          .
        </p>
      </PublicHero>
      <div className="wrap pb-16">
        <div className="max-w-3xl divide-y divide-line border-y border-line">
          {QUESTIONS.map((x) => (
            <details key={x.id} className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 [&::-webkit-details-marker]:hidden">
                <h2 className="font-semibold text-ink-900">{x.q}</h2>
                <Plus size={18} aria-hidden="true" className="shrink-0 text-ink-500 transition-transform duration-200 group-open:rotate-45" />
              </summary>
              {/* The anchor sits inside, so a link to one question opens it. */}
              <p id={x.id} className="scroll-mt-24 pb-5 text-ink-700">
                {x.a}
              </p>
            </details>
          ))}
        </div>
      </div>
    </PublicPage>
  );
}
