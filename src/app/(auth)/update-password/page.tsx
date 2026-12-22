import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { updatePasswordVerifyPath } from "@/lib/access";
import { getSession } from "@/lib/session";
import { Notice, PageSkeleton } from "@/components/ui";
import { UpdatePasswordForm } from "../forms";

export const metadata: Metadata = { title: "Choose a new password" };

async function Content() {
  const session = await getSession();
  if (!session) {
    return (
      <Notice kind="warn" title="Your reset link has expired">
        Links work once and for a limited time. <Link className="underline" href="/forgot-password">Request a new link</Link>.
      </Notice>
    );
  }
  if (session.ctx.nextLevel === "aal2" && session.ctx.currentLevel !== "aal2") redirect(updatePasswordVerifyPath());
  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-white p-5">
      <UpdatePasswordForm />
    </div>
  );
}

export default function UpdatePasswordPage() {
  return (
    <div className="grid gap-5">
      <h1 className="font-display text-3xl">Choose a new password</h1>
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </div>
  );
}
