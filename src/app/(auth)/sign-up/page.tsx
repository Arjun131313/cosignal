import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/env";
import { BETA_NOTE } from "@/lib/proposition";
import { signUpOpen } from "@/lib/sign-up-open";
import { SetupNotice } from "@/components/setup-notice";
import { RequestInvitationLink } from "@/components/request-invitation-link";
import { SignUpForm } from "../forms";

export const metadata: Metadata = {
  title: "Create an account",
  description: "Join as an investor or a property operator. Members are checked before they can find each other.",
};

const link = "font-medium text-ink-900 underline underline-offset-2";

const SIDES = {
  investor: {
    title: "I am an investor",
    points: ["Free for investors", "Keep a record of what you have lent, confirmed by both sides", "Try finding operators in a demonstration with made-up people"],
    next: "You can record loans you have already agreed. Before you could find other members, we would check your ID and that you have funds to lend, on a video call. Those checks are not open yet. They are not a credit check or a guarantee. You could lose everything you lend.",
  },
  operator: {
    title: "I am a property operator",
    points: ["Show your projects and past loans", "Let lenders confirm whether each loan was repaid", "Keep your lenders up to date in one place"],
    next: "You set up two-step sign-in next, so have your phone with you. Before investors could find you, we would check your ID and your business. Those checks are not open yet, and they are not a credit check or a guarantee.",
  },
} as const;

async function BetaNote() {
  if (await signUpOpen()) return null;
  return <p className="mt-2 text-ink-700">{BETA_NOTE}</p>;
}

function ChooseSide() {
  return (
    <div className="grid gap-5">
      <div>
        <h1 className="font-display text-3xl">Create an account</h1>
        <p className="mt-2 text-ink-700">Which one are you? You can add the other later.</p>
      </div>
      {!isSupabaseConfigured() && <SetupNotice />}
      {(["investor", "operator"] as const).map((side) => (
        <Link key={side} href={`/sign-up?as=${side}`} className="group block rounded-[var(--radius-card)] border border-line bg-white p-5 transition-colors hover:border-ink-900">
          <span className="flex items-center justify-between gap-3 text-lg font-semibold text-ink-900">
            {SIDES[side].title}
            <ArrowRight size={18} aria-hidden="true" className="shrink-0 transition-transform group-hover:translate-x-0.5" />
          </span>
          <span className="mt-2 grid gap-1 text-sm text-ink-700">
            {SIDES[side].points.map((p) => (
              <span key={p}>{p}</span>
            ))}
          </span>
        </Link>
      ))}
      <Suspense fallback={<p className="mt-2 text-ink-700">{BETA_NOTE}</p>}>
        <BetaNote />
      </Suspense>
      <ul className="grid gap-2 border-t border-line pt-5 text-ink-700">
        <li>
          Have an invitation?{" "}
          <Link href="/join" className={link}>
            Accept it
          </Link>
        </li>
        <li>
          Lent to somebody who asked you to confirm it?{" "}
          <Link href="/invitation" className={link}>
            Add your side of the loan
          </Link>
        </li>
        <li>
          Already have an account?{" "}
          <Link href="/sign-in" className={link}>
            Sign in
          </Link>
        </li>
        <li>
          Only looking?{" "}
          <Link href="/demo" className={link}>
            Try the demo
          </Link>
          , no account needed.
        </li>
      </ul>
      <RequestInvitationLink />
    </div>
  );
}

async function Form({ side }: { side: "investor" | "operator" }) {
  return <SignUpForm role={side} open={await signUpOpen()} />;
}

async function Step({ searchParams }: { searchParams: PageProps<"/sign-up">["searchParams"] }) {
  const as = (await searchParams).as;
  if (as !== "investor" && as !== "operator") return <ChooseSide />;
  return (
    <div className="grid gap-5">
      <div>
        <Link href="/sign-up" className="text-sm font-medium text-ink-700 underline underline-offset-2">
          Back
        </Link>
        <h1 className="mt-3 font-display text-3xl">Create your {as} account</h1>
        <p className="mt-2 text-ink-700">{SIDES[as].next}</p>
      </div>
      {!isSupabaseConfigured() && <SetupNotice />}
      <div className="rounded-[var(--radius-card)] border border-line bg-white p-5">
        <Suspense fallback={<div className="h-96" role="status" aria-label="Loading the form" />}>
          <Form side={as} />
        </Suspense>
      </div>
      <RequestInvitationLink />
      <p className="text-sm text-ink-700">
        We never ask you to upload a passport or a bank statement here.{" "}
        <Link href="/demo/join" className={link}>
          See how the checks work
        </Link>
      </p>
    </div>
  );
}

export default function SignUpPage({ searchParams }: PageProps<"/sign-up">) {
  return (
    <Suspense fallback={<div className="h-[36rem]" role="status" aria-label="Loading" />}>
      <Step searchParams={searchParams} />
    </Suspense>
  );
}
