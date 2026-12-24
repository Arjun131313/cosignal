import type { Metadata } from "next";
import Link from "next/link";
import { isSupabaseConfigured } from "@/lib/env";
import { SetupNotice } from "@/components/setup-notice";
import { BETA_NOTE } from "@/lib/proposition";
import { RequestInvitationLink } from "@/components/request-invitation-link";
import { SignUpForm } from "../forms";

export const metadata: Metadata = {
  title: "Create an account",
  description: "Create an account with the invitation code you were given, as a private investor, a property operator or a builder.",
};

export default function SignUpPage() {
  return (
    <div className="grid gap-5">
      <div>
        <h1 className="font-display text-3xl">Create an account</h1>
        <p className="mt-2 text-ink-700">{BETA_NOTE}</p>
        <p className="mt-2 text-ink-700">
          No code?{" "}
          <Link href="/demo" className="font-medium text-ink-900 underline underline-offset-2">
            Try the demo
          </Link>
          , no account needed.
        </p>
      </div>
      {!isSupabaseConfigured() && <SetupNotice />}
      <div className="rounded-[var(--radius-card)] border border-line bg-white p-5">
        <SignUpForm />
      </div>
      <RequestInvitationLink />
      <details className="fold text-sm text-ink-700">
        <summary>What we ask for after you sign up</summary>
        <dl className="mt-2 grid gap-3">
          <div>
            <dt className="font-semibold text-ink-900">Investors</dt>
            <dd>A few questions about your country, experience, investor category, how much you might lend and the main risks, then the terms of a loan you have already agreed, or the code an operator sent you. Nothing to upload.</dd>
          </div>
          <div>
            <dt className="font-semibold text-ink-900">Operators</dt>
            <dd>An authenticator app on your phone, your company number (or your trading name and business address if you are a sole trader or partnership), a short introduction, and the terms of a loan you already have.</dd>
          </div>
        </dl>
        <p className="mt-3">
          We do not ask for passports, bank statements or card details. Identity and proof of funds checks are planned:{" "}
          <Link href="/demo/join" className="font-medium text-ink-900 underline underline-offset-2">
            see how they would work
          </Link>
          .
        </p>
      </details>
    </div>
  );
}
