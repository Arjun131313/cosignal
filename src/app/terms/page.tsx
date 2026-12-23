import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LEGAL, LEGAL_PUBLISHED } from "@/lib/legal";
import { LegalSections } from "@/components/legal-document";
import { PublicHero, PublicPage } from "@/components/site-chrome";

export const metadata: Metadata = { title: LEGAL_PUBLISHED ? LEGAL.terms.title : "Page not found" };

/** Does not exist until a solicitor has approved the wording (see src/lib/legal). */
export default function TermsPage() {
  if (!LEGAL_PUBLISHED) notFound();
  return (
    <PublicPage>
      <PublicHero title={LEGAL.terms.title}>
        <p>{LEGAL.terms.intro}</p>
      </PublicHero>
      <div className="wrap pb-20">
        <LegalSections doc={LEGAL.terms} />
      </div>
    </PublicPage>
  );
}
