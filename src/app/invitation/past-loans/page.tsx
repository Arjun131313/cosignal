import type { Metadata } from "next";
import { BRAND } from "@/lib/brand";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { InvitationChoices } from "../choices";

export const metadata: Metadata = { title: "Your invitation", referrer: "no-referrer" };

const POINTS = [
  ["Say what really happened", "For each loan, say whether it was repaid in full and when, or that you do not recognise it. You answer before you see what the operator said."],
  ["Who sees your name", "The operator sees your name and your answers. Our staff can see your name if they review the loans. People the operator shares with see the result, or that your answers differ, but not your name."],
  ["Nothing to upload", "A free account needs your name, an email address and a password. No documents or bank details."],
] as const;

export default function PastLoansInvitationPage() {
  return (
    <PublicPage>
      <PublicHero title="Someone you lent to is asking what happened to their past loans">
        <p>
          {BRAND} keeps records of private property loans. The marketplace here is a demonstration, but loan records are real. We never hold or move money.
        </p>
      </PublicHero>
      <section className="wrap grid items-start gap-8 pb-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <InvitationChoices joinHref="/app/past-loans/open" />
        <div>
          <h2 className="text-xl font-semibold text-ink-900">What we ask</h2>
          <dl className="mt-4 grid gap-5">
            {POINTS.map(([title, body]) => (
              <div key={title}>
                <dt className="font-semibold text-ink-900">{title}</dt>
                <dd className="mt-1 text-sm text-ink-700">{body}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-6 border-t border-line pt-4 text-sm text-ink-700">
            Only continue if you know the person who sent this and you have lent them money. We will never ask you to pay anything, and answering is not an offer to lend again.
          </p>
        </div>
      </section>
    </PublicPage>
  );
}
