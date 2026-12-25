"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { formatDate } from "@/lib/format";
import { useLinkCode } from "@/lib/use-link-code";
import { Button, FormMessage, buttonClass } from "@/components/ui";
import { confirmApplicationAction, readApplicationAction, withdrawApplicationAction, type Application, type LinkAnswer } from "../link-actions";

const FAILED = "That did not work just now. Please try again in a few minutes.";
const NEXT = {
  waiting: "Your address is confirmed. A person reads each application, and we email you either way. There is nothing more to do.",
  invited: "You have a place. We emailed you an invitation, which lasts 14 days. Look in your spam folder if you cannot find it, or write to us for a new one.",
} as const;

export function MyApplication() {
  const code = useLinkCode();
  const [found, setFound] = useState<LinkAnswer<Application | null>>();
  const [withdrawn, setWithdrawn] = useState(false);
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState("");
  const [busy, start] = useTransition();
  useEffect(() => {
    if (code) start(async () => setFound(await readApplicationAction(code)));
  }, [code]);

  if (withdrawn) return <FormMessage ok message="Withdrawn. We have deleted your application and your address." />;
  if (code === null || (code && !found)) return <p role="status" className="text-ink-600">Finding your application…</p>;
  if (found && !found.ok) return <FormMessage ok={false} message={FAILED} />;
  const a = found?.ok ? found.value : null;
  if (!a)
    return (
      <div className="grid gap-4">
        <h2 className="text-xl font-semibold text-ink-900">We cannot find that application</h2>
        <p className="text-ink-700">It may have been withdrawn, answered or not confirmed within 7 days, or a newer email may have a newer link. If you copied the link, check you have all of it.</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/request-invitation" className={buttonClass("primary")}>
            Apply again
          </Link>
          <Link href="/contact" className={buttonClass("secondary")}>
            Contact us
          </Link>
        </div>
      </div>
    );
  const run = (what: () => Promise<void>) => start(async () => (setProblem(""), await what()));
  return (
    <div className="grid gap-5">
      <dl className="grid gap-3 border-b border-line pb-5 text-ink-700 sm:grid-cols-3">
        {[
          ["Reference", a.reference],
          ["Applying as", a.side === "investor" ? "An investor" : "A property operator"],
          ["Applied", formatDate(a.applied_at)],
        ].map(([t, d]) => (
          <div key={t}>
            <dt className="text-sm">{t}</dt>
            <dd className="font-semibold text-ink-900">{d}</dd>
          </div>
        ))}
      </dl>
      <FormMessage ok={false} message={problem} />
      {a.state === "unconfirmed" ? (
        <>
          <p className="text-ink-700">Press the button to confirm this email address is yours. Until you do, nobody reads your application.</p>
          <div>
            <Button
              size="lg"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const done = await confirmApplicationAction(code!);
                  if (!done.ok || !done.value) return setProblem(FAILED);
                  setFound({ ok: true, value: { ...a, state: "waiting" } });
                })
              }
            >
              {busy ? "Confirming…" : "Confirm"}
            </Button>
          </div>
        </>
      ) : (
        <p role="status" className="text-ink-700">
          {NEXT[a.state]}
        </p>
      )}
      <div className="border-t border-line pt-5">
        {asking ? (
          <div className="grid gap-3" role="group" aria-label="Withdraw your application">
            <p className="text-ink-700">We will delete your application and your address{a.state === "invited" ? ", and your invitation will stop working" : ""}. You can apply again later.</p>
            <div className="flex flex-wrap gap-3">
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const done = await withdrawApplicationAction(code!);
                    if (!done.ok) return setProblem(FAILED);
                    setWithdrawn(true);
                  })
                }
              >
                Withdraw and delete
              </Button>
              <Button variant="ghost" onClick={() => setAsking(false)}>
                Keep it
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="ghost" size="sm" onClick={() => setAsking(true)}>
            Withdraw my application
          </Button>
        )}
      </div>
    </div>
  );
}
