import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { Card, Notice, buttonClass } from "@/components/ui";
import { ContactForm } from "./form";

export const metadata: Metadata = {
  title: "Contact",
  description: "How to get in touch with us, and what we can and cannot help with.",
};

const link = "font-semibold text-ink-900 underline underline-offset-2";

async function Form() {
  const session = await getSession();
  const supabase = await createClient();
  if (!supabase) return <Notice kind="warn">Messages are not set up on this site yet, so there is no form to fill in.</Notice>;
  const { data: open } = await supabase.rpc("contact_form_open");
  if (open) {
    return (
      <Card>
        <ContactForm email={session?.ctx.email ?? null} />
      </Card>
    );
  }
  return (
    <Card>
      <h2 className="text-lg font-semibold text-ink-900">Members can write to us now</h2>
      <p className="mt-2 text-sm text-ink-700">Sign in and the form appears here. We will open it to everyone once our privacy notice is published, because until then we do not collect email addresses from visitors.</p>
      <Link href="/sign-in?next=/contact" className={buttonClass("primary", "md", "mt-4")}>
        Sign in to write to us
      </Link>
    </Card>
  );
}

export default function ContactPage() {
  return (
    <PublicPage>
      <PublicHero title="Contact us">
        <p>
          A person reads every message. For quick answers, see{" "}
          <Link href="/support" className={link}>
            Support
          </Link>
          .
        </p>
      </PublicHero>
      <div className="wrap pb-16">
        <div className="max-w-xl">
          <Suspense fallback={<div className="h-40 animate-pulse rounded-[var(--radius-card)] bg-ink-100" role="status" aria-label="Loading the form" />}>
            <Form />
          </Suspense>
          <p className="mt-6 text-sm text-ink-600">
            Interested in the pilot? Read{" "}
            <Link href="/#pilot" className={link}>
              about the founding pilot
            </Link>
            .
          </p>
        </div>
      </div>
    </PublicPage>
  );
}
