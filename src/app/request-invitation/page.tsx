import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { invitationRequestsOpen } from "@/lib/invitation-requests-open";
import { getSession } from "@/lib/session";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { Bullets } from "@/components/info-page";
import { Card, buttonClass } from "@/components/ui";
import { RequestInvitationForm } from "./form";

export const metadata: Metadata = {
  title: "Apply for early access",
  description: "Ask to join as an investor or a property operator. We confirm your email address, then a person reads your application.",
};

async function Form() {
  if (await getSession()) {
    return (
      <Card>
        <h2 className="text-lg font-semibold text-ink-900">You already have an account</h2>
        <Link href="/app" className={buttonClass("primary", "md", "mt-4")}>
          Go to your account
        </Link>
      </Card>
    );
  }
  if (await invitationRequestsOpen()) {
    return (
      <Card>
        <RequestInvitationForm />
      </Card>
    );
  }
  return (
    <Card>
      <h2 className="text-lg font-semibold text-ink-900">Applications are not open yet</h2>
      <p className="mt-2 text-sm text-ink-700">
        We do not collect email addresses from visitors until our privacy notice is published. If you have lent to an operator who is already a member, they can send you a code.
      </p>
      <Link href="/sign-up" className={buttonClass("primary", "md", "mt-4")}>
        I have a code
      </Link>
    </Card>
  );
}

export default function RequestInvitationPage() {
  return (
    <PublicPage>
      <PublicHero title="Apply for early access">
        <p>We are letting people in a few at a time. Tell us which side you are on. A person reads each application and we will email you our answer.</p>
      </PublicHero>
      <div className="wrap grid items-start gap-10 pb-16 lg:grid-cols-2">
        <Suspense fallback={<div className="h-40 animate-pulse rounded-[var(--radius-card)] bg-ink-100" role="status" aria-label="Loading the form" />}>
          <Form />
        </Suspense>
        <section aria-labelledby="h-today" className="text-ink-700">
          <h2 id="h-today" className="mb-3 text-xl font-semibold text-ink-900">
            What an account does today
          </h2>
          <Bullets
            items={[
              "It keeps a record of a private loan you have already agreed, which both sides confirm.",
              "It does not introduce investors to operators. The marketplace is a demonstration with fictional people and projects.",
              "We never hold or move money. Lending to property projects can lose some or all of your money.",
            ]}
          />
        </section>
      </div>
    </PublicPage>
  );
}
