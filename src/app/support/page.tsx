import type { Metadata } from "next";
import Link from "next/link";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { HelpSearch } from "./help-search";

export const metadata: Metadata = {
  title: "Help centre",
  description: "Answers about joining, checks, recording a loan, two-step sign-in and what we do with your information.",
};

const link = "font-semibold text-ink-900 underline underline-offset-2";

export default function SupportPage() {
  return (
    <PublicPage>
      <PublicHero title="Help centre">
        <p>
          No account needed. If your question is not here,{" "}
          <Link href="/contact" className={link}>
            write to us
          </Link>
          . Cannot sign in? See{" "}
          <Link href="/account-recovery" className={link}>
            getting back into your account
          </Link>
          .
        </p>
      </PublicHero>
      <div className="wrap pb-16">
        <HelpSearch />
      </div>
    </PublicPage>
  );
}
