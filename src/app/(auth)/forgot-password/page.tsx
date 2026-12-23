import type { Metadata } from "next";
import { isSupabaseConfigured } from "@/lib/env";
import { SetupNotice } from "@/components/setup-notice";
import { ResetRequestForm } from "../forms";

export const metadata: Metadata = {
  title: "Reset your password",
  description: "Ask for a link to choose a new password.",
};

export default function ForgotPasswordPage() {
  return (
    <div className="grid gap-5">
      <h1 className="font-display text-3xl">Reset your password</h1>
      <p className="text-ink-700">Enter the email address you signed up with. We will send a link to choose a new password.</p>
      {!isSupabaseConfigured() && <SetupNotice />}
      <div className="rounded-[var(--radius-card)] border border-line bg-white p-5">
        <ResetRequestForm />
      </div>
    </div>
  );
}
