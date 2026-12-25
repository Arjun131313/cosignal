import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { safeNextPath } from "@/lib/access";
import { isSupabaseConfigured } from "@/lib/env";
import { SetupNotice } from "@/components/setup-notice";
import { Notice } from "@/components/ui";
import { SignInForm } from "../forms";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your loan records, messages and track record.",
};

async function SignInContent({ searchParams }: { searchParams: PageProps<"/sign-in">["searchParams"] }) {
  const sp = await searchParams;
  const next = safeNextPath(typeof sp.next === "string" ? sp.next : undefined);
  const linkError = sp.error === "link";
  return (
    <>
      {linkError && (
        <Notice kind="warn" title="That link did not work">
          It may have expired or already been used. Try to sign in. If you were confirming your email address,{" "}
          <Link className="font-semibold underline" href="/confirm-email">ask for a new link</Link>. If you were choosing a new password,{" "}
          <Link className="font-semibold underline" href="/forgot-password">ask for that again</Link>.
        </Notice>
      )}
      <SignInForm next={next} />
    </>
  );
}

export default function SignInPage(props: PageProps<"/sign-in">) {
  return (
    <div className="grid gap-5">
      <h1 className="font-display text-3xl">Sign in</h1>
      {!isSupabaseConfigured() && <SetupNotice />}
      <div className="grid gap-4 rounded-[var(--radius-card)] border border-line bg-white p-5">
        <Suspense fallback={<SignInForm />}>
          <SignInContent searchParams={props.searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
