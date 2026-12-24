import type { Metadata } from "next";
import Link from "next/link";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { InfoSection } from "@/components/info-page";
import { buttonClass } from "@/components/ui";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = {
  title: "About",
  description: "Why we built a place to record private property loans, how it works and what we stand by. We never hold or move money.",
};

export default function AboutPage() {
  return (
    <PublicPage>
      <PublicHero title={`About ${BRAND}`}>
        <p>
          Private property loans are often agreed over a few emails, with each side keeping its own notes. {BRAND} gives both sides one record of the loan, so there is a shared answer to what was lent, what was
          repaid and when.
        </p>
      </PublicHero>
      <div className="wrap pb-16">
        <InfoSection id="principles" title="How we run it">
          <p>
            You agree the loan and pay each other directly. We keep the record, and we never hold or move money. When something happens, such as money being sent or building work finishing, one side writes it
            down and the other confirms it. If you disagree, the step shows as disputed.
          </p>
          <p>
            On a loan both sides have joined, a missed due date, a reported delay or a dispute stays on the record. Neither side can delete or hide it. Each figure also says whether the operator typed it in or both sides confirmed it. We plan to check
            loans against documents, but do not yet.
          </p>
          <p>Operators pay a flat monthly fee. Paying more does not change what their record says.</p>
        </InfoSection>
        <InfoSection id="stage" title="Where we are">
          <p>
            The marketplace is a demonstration with fictional data. Loan records, messages and repayment tracking already work for
            loans members agree privately. Introductions stay off until we have written specialist regulatory advice.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link href="/trust" className={buttonClass("secondary")}>
              Trust Centre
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
