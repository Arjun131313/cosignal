import type { Metadata } from "next";
import { BRAND } from "@/lib/brand";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { InvitationChoices } from "./choices";

export const metadata: Metadata = { title: "Your invitation", referrer: "no-referrer" };

const STEPS = [
  ["Create a free account", "Your name, an email address and a password. Nothing to upload."],
  ["Enter the loan as you understand it", "The amount, interest rate, length and start date you agreed. You type your own, so a mistake on either side shows."],
  ["Confirm each step as it happens", "Money sent, works finished, loan repaid. A step counts only when you both confirm it. If you disagree, it shows as disputed."],
] as const;

export default function InvitationPage() {
  return (
    <PublicPage>
      <PublicHero title="Someone you lent to has started a record of your loan">
        <p>
          {BRAND} keeps one record of a private loan that both sides confirm. The marketplace here is a demonstration, but loan records are real. We never hold or move money.
        </p>
      </PublicHero>
      <section className="wrap grid items-start gap-8 pb-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <InvitationChoices />
        <div>
          <h2 className="text-xl font-semibold text-ink-900">What happens next</h2>
          <ol className="mt-4 grid gap-5">
            {STEPS.map(([title, body], i) => (
              <li key={title} className="grid grid-cols-[2rem_1fr] gap-3">
                <span className="num grid size-8 place-items-center rounded-full bg-ink-900 text-sm font-semibold text-white" aria-hidden="true">
                  {i + 1}
                </span>
                <div>
                  <h3 className="font-semibold text-ink-900">{title}</h3>
                  <p className="mt-1 text-sm text-ink-700">{body}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-6 border-t border-line pt-4 text-sm text-ink-700">
            Only continue if you know the person who sent this and you have lent them money. We will never ask you to pay anything. Lending puts your money at risk, and a record here is not a guarantee that you will be repaid.
          </p>
        </div>
      </section>
    </PublicPage>
  );
}
