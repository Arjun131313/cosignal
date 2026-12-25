import type { Metadata } from "next";
import Link from "next/link";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { Bullets, InfoSection, OnThisPage } from "@/components/info-page";
import { CHECKS, ROLE_CHECKS } from "@/lib/verification";

export const metadata: Metadata = {
  title: "What we check",
  description: "What we check about investors and operators before they can find each other, how, and what each check does not tell you.",
};

const link = "font-semibold text-ink-900 underline underline-offset-2";

const SECTIONS = [
  { id: "investors", label: "Investors" },
  { id: "operators", label: "Operators" },
  { id: "decision", label: "Who decides" },
  { id: "documents", label: "Your documents" },
  { id: "labels", label: "Track record labels" },
] as const;

export default function VerificationPage() {
  return (
    <PublicPage>
      <PublicHero title="What we check">
        <p>Every check here is built, but none is open yet: we need to publish our privacy notice first. None of them is a credit check, a guarantee or an audit.</p>
      </PublicHero>
      <div className="wrap pb-16">
        <OnThisPage items={SECTIONS} />
        {(["investor", "operator"] as const).map((role) => (
          <InfoSection key={role} id={`${role}s`} title={role === "investor" ? "Investors" : "Operators"}>
            <dl className="divide-y divide-line border-y border-line">
              {ROLE_CHECKS[role].map((k) => (
                <div key={k} className="grid gap-x-8 gap-y-1 py-4 sm:grid-cols-[12rem_1fr]">
                  <dt className="font-semibold text-ink-900">{CHECKS[k].label}</dt>
                  <dd>
                    {CHECKS[k].why} <span className="block text-ink-600">{CHECKS[k].limit}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </InfoSection>
        ))}
        <InfoSection id="decision" title="Who decides">
          <Bullets
            items={[
              "One member of our staff goes through the checks and recommends. A different one decides.",
              "If we say no, you see the reason and can ask for a different person to look again.",
              "Most checks have an end date. When one runs out, you cannot find new people until it is done again. Your existing loans and messages are not affected.",
              "If you change a detail we have checked, such as your name, that check has to be done again.",
            ]}
          />
        </InfoSection>
        <InfoSection id="documents" title="Your documents">
          <p>You show them on a video call or to a specialist provider. We write down what was looked at, how and when. We do not keep the document, your balance or your account number. A provider may keep a copy, and you would see its own privacy notice first.</p>
          <p>Operators see that an investor&rsquo;s checks passed. They never see documents, balances or account details.</p>
        </InfoSection>
        <InfoSection id="labels" title="Labels on a track record">
          <p>Approval is about the person. It says nothing about a loan. On a track record, each figure says whether the operator typed it in, both sides confirmed it, or it was checked against a document. We do not check loan documents yet.</p>
          <p><Link href="/trust#evidence" className={link}>What each label means</Link></p>
        </InfoSection>
      </div>
    </PublicPage>
  );
}
