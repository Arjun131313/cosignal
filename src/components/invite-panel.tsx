"use client";

import { useState } from "react";
import Link from "next/link";
import { inviteMessage, type InviteFor } from "@/lib/invite-link";
import { Button, buttonClass } from "./ui";

/** The one time a code is shown, with a message ready to send. */
export function InvitePanel({ code, intro, days, what, href, hrefLabel, withLink = true }: { code: string; intro: string; days: number; what: InviteFor; href?: string; hrefLabel?: string; withLink?: boolean }) {
  const [copied, setCopied] = useState<"link" | "code" | null>(null);
  const copy = async (which: "link" | "code") => {
    await navigator.clipboard?.writeText(which === "code" ? code : inviteMessage(window.location.origin, code, what));
    setCopied(which);
  };
  return (
    <div className="grid gap-4" data-testid="invite-code-panel">
      <p role="status" className="rounded-lg bg-signal-50 px-3 py-2 text-sm text-signal-700">
        {intro}
      </p>
      <p className="rounded-lg border border-dashed border-ink-300 bg-paper px-4 py-6 text-center font-mono text-2xl tracking-[0.18em] text-ink-900 sm:text-3xl" data-testid="invite-code">
        {code}
      </p>
      <p className="text-sm text-ink-700">
        This is the only time we show the code: we keep only a scrambled copy. It works for one person and expires in {days} days. Check you are sending it to the right one.{" "}
        {what === "loan" ? "If it is lost, you can make a new one from the loan record." : "If it is lost, you can make a new one from the Past loans page."}
      </p>
      <div className="flex flex-wrap gap-2">
        {withLink && (
          <Button type="button" onClick={() => copy("link")}>
            {copied === "link" ? "Copied" : "Copy the invitation"}
          </Button>
        )}
        <Button type="button" variant="secondary" onClick={() => copy("code")}>
          {copied === "code" ? "Copied" : "Copy only the code"}
        </Button>
        {href && (
          <Link href={href} className={buttonClass(withLink ? "ghost" : "primary")}>
            {hrefLabel}
          </Link>
        )}
      </div>
    </div>
  );
}
