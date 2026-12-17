import type { Metadata } from "next";
import { isSupabaseConfigured } from "@/lib/env";
import { SetupNotice } from "@/components/setup-notice";
import { SignUpForm } from "../forms";

export const metadata: Metadata = { title: "Create an account" };

export default function SignUpPage() {
  return (
    <div className="grid gap-5">
      <h1 className="font-display text-3xl">Create an account</h1>
      {!isSupabaseConfigured() && <SetupNotice />}
      <div className="rounded-[var(--radius-card)] border border-line bg-white p-5">
        <SignUpForm />
      </div>
    </div>
  );
}
