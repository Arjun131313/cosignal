"use client";

import Link from "next/link";
import { useActionState, useEffect, useState, useTransition } from "react";
import type { InvitationState } from "@/lib/database.types";
import { invitationWords } from "@/lib/invitation-state";
import { codeFromHash, useInviteCode } from "@/lib/invite-link";
import { Button, Field, FormMessage, buttonClass } from "@/components/ui";
import { acceptInvitationAction, checkInvitationAction } from "./actions";

/** Shows what the invitation is for. Nothing is used up until an account is created or the button is pressed. */
export function JoinInvitation({ signedInAs }: { signedInAs: string | null }) {
  const fromLink = useInviteCode();
  const [typed, setTyped] = useState("");
  const code = typed || fromLink;
  const [found, setFound] = useState<{ code: string; state: InvitationState | null }>();
  const [checking, startCheck] = useTransition();
  const [accepted, accept, accepting] = useActionState(acceptInvitationAction, {});
  useEffect(() => {
    if (!code) return;
    startCheck(async () => setFound({ code, state: await checkInvitationAction(code) }));
  }, [code]);

  if (!code || found?.state?.state === "unknown")
    return (
      <form
        className="grid gap-4"
        aria-label="Enter your code"
        onSubmit={(e) => {
          e.preventDefault();
          const given = String(new FormData(e.currentTarget).get("code") ?? "");
          setTyped(codeFromHash(given) || given || "?");
        }}
      >
        {found && !checking && <FormMessage ok={false} message={`${invitationWords({ state: "unknown" }).title}. ${invitationWords({ state: "unknown" }).text}`} />}
        <Field label="Invitation code" name="code" autoComplete="off" hint="16 characters, for example 1A2B-3C4D-5E6F-7A8B. If you were sent a link, open it again instead." />
        <div>
          <Button type="submit" disabled={checking}>
            {checking ? "Checking…" : "Check my invitation"}
          </Button>
        </div>
      </form>
    );
  if (!found || found.code !== code) return <p role="status" className="text-ink-600">Checking your invitation…</p>;
  if (!found.state) return <FormMessage ok={false} message="We could not check your invitation just now. Please try again in a few minutes. It has not been used." />;
  const s = found.state;
  const words = invitationWords(s);
  if (s.state !== "ready")
    return (
      <div className="grid gap-4">
        <h2 className="text-xl font-semibold text-ink-900">{words.title}</h2>
        <p className="text-ink-700">{words.text}</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/sign-in" className={buttonClass("primary")}>
            Sign in
          </Link>
          <Link href="/contact" className={buttonClass("secondary")}>
            Contact us
          </Link>
        </div>
      </div>
    );
  if (s.for !== "membership")
    return (
      <div className="grid gap-4">
        <h2 className="text-xl font-semibold text-ink-900">This is about a loan you have already made</h2>
        <Link href={s.for === "past-loans" ? "/invitation/past-loans" : "/invitation"} className={buttonClass("primary")}>
          Continue
        </Link>
      </div>
    );
  return (
    <div className="grid gap-4">
      <h2 className="text-xl font-semibold text-ink-900">{words.title}</h2>
      <p className="text-ink-700">{words.text}</p>
      {signedInAs ? (
        <form action={accept} className="grid gap-3" aria-label="Accept your invitation">
          <p className="text-sm text-ink-700">
            You are signed in as <span className="break-all font-semibold text-ink-900">{signedInAs}</span>. Accepting adds this role to your account. Your checks still have to be approved.
          </p>
          <input type="hidden" name="code" value={code} />
          <FormMessage ok={false} message={accepted.message} />
          <div>
            <Button type="submit" disabled={accepting}>
              {accepting ? "Adding…" : "Accept"}
            </Button>
          </div>
        </form>
      ) : (
        <>
          <Link href={`/sign-up?as=${s.side}`} className={buttonClass("primary", "lg")}>
            Create my account
          </Link>
          <Link href="/sign-in?next=/join" className={buttonClass("secondary", "lg")}>
            I already have an account
          </Link>
        </>
      )}
    </div>
  );
}
