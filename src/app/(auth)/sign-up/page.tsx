import type { Metadata } from "next";
import Link from "next/link";
import { isSupabaseConfigured } from "@/lib/env";
import { SetupNotice } from "@/components/setup-notice";
import { PROPOSITION } from "@/lib/proposition";
import { SignUpForm } from "../forms";

export const metadata: Metadata = { title: "Create an account" };

export default function SignUpPage() {
  return (
    <div className="grid gap-5">
      <div>
        <h1 className="font-display text-3xl">Create an account</h1>
        <p className="mt-2 text-ink-700">{PROPOSITION.short}</p>
        <p className="mt-2 text-ink-700">We are in private beta, so you need an invitation code to create an account.</p>
        <p className="mt-2 text-sm text-ink-500">Free for capital investors. Operators choose a plan after their checks.{" "}
          <Link href="/demo/join" className="font-medium text-ink-900 underline underline-offset-2">
            See the checks in the demonstration
          </Link>
          .
        </p>
      </div>
      {!isSupabaseConfigured() && <SetupNotice />}
      <div className="rounded-[var(--radius-card)] border border-line bg-white p-5">
        <SignUpForm />
      </div>
    </div>
  );
}
