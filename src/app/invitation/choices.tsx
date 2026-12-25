"use client";

import Link from "next/link";
import { useInviteCode } from "@/lib/invite-link";
import { buttonClass } from "@/components/ui";

/** Both routes pick the code up again from this browser tab, so nobody has to copy it. */
export function InvitationChoices({ joinHref = "/app/deals/join" }: { joinHref?: "/app/deals/join" | "/app/past-loans/open" }) {
  const code = useInviteCode();
  return (
    <div className="grid gap-4 rounded-[var(--radius-card)] border border-line bg-white p-6">
      <h2 className="text-xl font-semibold text-ink-900">Add your side</h2>
      {code ? (
        <p className="text-sm text-ink-700">
          Your code is <span className="font-mono font-semibold text-ink-900">{code}</span>. We fill it in for you.
        </p>
      ) : (
        <p className="text-sm text-ink-700">Have the 16-character code ready, or open the link you were sent again.</p>
      )}
      <Link href="/sign-up?as=investor" className={buttonClass("primary", "lg")}>
        Create a free account
      </Link>
      <Link href={joinHref} className={buttonClass("secondary", "lg")}>
        I already have an account
      </Link>
    </div>
  );
}
