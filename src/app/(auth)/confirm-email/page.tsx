import type { Metadata } from "next";
import { isSupabaseConfigured } from "@/lib/env";
import { SetupNotice } from "@/components/setup-notice";
import { ConfirmAgainForm } from "../forms";

export const metadata: Metadata = {
  title: "Send the link again",
  description: "Ask for a new link to confirm your email address.",
};

export default function ConfirmEmailPage() {
  return (
    <div className="grid gap-5">
      <h1 className="font-display text-3xl">Send the link again</h1>
      <p className="text-ink-700">Enter the email address you signed up with. If an account is waiting for that address to be confirmed, we will send a new link. You do not need your invitation code again.</p>
      {!isSupabaseConfigured() && <SetupNotice />}
      <div className="rounded-[var(--radius-card)] border border-line bg-white p-5">
        <ConfirmAgainForm />
      </div>
    </div>
  );
}
