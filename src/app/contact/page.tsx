import type { Metadata } from "next";
import Link from "next/link";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { DemoActionButton } from "@/components/market/actions";
import { buttonClass } from "@/components/ui";

export const metadata: Metadata = { title: "Contact" };

const TOPICS = ["A question about my account", "Joining the founding pilot", "Press or partnerships"] as const;

export default function ContactPage() {
  return (
    <PublicPage>
      <PublicHero title="Contact us" eyebrow="Demonstration">
        <p>
          This form does not send yet: a monitored address opens before the private beta. For quick answers, see{" "}
          <Link href="/support" className="font-semibold text-ink-900 underline underline-offset-2">
            Support
          </Link>
          .
        </p>
      </PublicHero>
      <div className="mx-auto max-w-6xl px-6 pb-16">
        <form aria-label="Contact form (demonstration)" className="grid max-w-xl gap-4 rounded-[var(--radius-card)] border border-line bg-white p-5">
          <label className="grid gap-1 text-sm font-medium text-ink-900">
            Topic
            <select name="topic" className="h-11 rounded-lg border border-line bg-white px-3 font-normal">
              {TOPICS.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-medium text-ink-900">
            Your email
            <input name="email" type="email" autoComplete="email" className="h-11 rounded-lg border border-line px-3 font-normal" />
          </label>
          <label className="grid gap-1 text-sm font-medium text-ink-900">
            Message
            <textarea name="message" rows={5} className="rounded-lg border border-line px-3 py-2 font-normal" />
          </label>
          <p className="text-xs text-ink-500">In the demonstration this form sends nothing and stores nothing. Please do not include financial details.</p>
          <DemoActionButton what="Sending a message" className={buttonClass("primary")}>
            Send message
          </DemoActionButton>
        </form>
        <p className="mt-6 text-sm text-ink-600">
          Want to take part now?{" "}
          <Link href="/#pilot" className="font-semibold text-ink-900 underline underline-offset-2">
            Join the founding pilot
          </Link>
          .
        </p>
      </div>
    </PublicPage>
  );
}
