import Link from "next/link";
import { Suspense } from "react";
import { EmailListForm } from "@/app/early-access/form";
import { BRAND } from "@/lib/brand";
import { listNotice, type ListSide } from "@/lib/email-list";
import { openList } from "@/lib/email-list-open";
import { EXAMPLE_LOANS, EXAMPLE_OPERATOR } from "@/lib/demo-data";
import { formatDate, formatPounds } from "@/lib/format";
import { PageH2 } from "./audience";
import { Rows } from "./proposition";
import { PublicPage } from "./site-chrome";
import { TwoKeys } from "./two-keys";
import { NOTICE_ID } from "./notice-id";
import { buttonClass, cx } from "./ui";

/** One set of questions, seen from each side of the table. */
const QUESTIONS = [
  {
    t: "Which loans have you repaid, and which were late?",
    lender: "Ask for every private loan from the last few years, not the best three. A late one with a clear reason tells you more than a perfect list nobody can confirm.",
    operator: "Write down every private loan with the date it was due and the date you paid it. Put the late ones in. An investor who finds one later will wonder what else is missing.",
  },
  {
    t: "Can I speak to somebody you have repaid?",
    lender: "Ask that person when the money was due and when it arrived. If the operator chose who you speak to, ask for a second name.",
    operator: "Ask two past lenders now whether they would take a call. It is an awkward favour to need in a hurry.",
  },
  {
    t: "Who else is owed money on this property?",
    lender: "A bank with a first charge is usually paid before you. Companies House lists the charges a company has registered, and your solicitor can check the title.",
    operator: "Have the amount and the lender ready for each charge. Anybody can look up the ones your company has registered at Companies House.",
  },
  {
    t: "What if the sale or the refinance is late?",
    lender: "Repayment often depends on one or the other. Ask to see the sums with six more months of costs in them.",
    operator: "Work out what six more months would cost, and where that money would come from, before somebody asks.",
  },
  {
    t: "Who exactly would I be lending to?",
    lender: "Whoever is named on the agreement owes you the money. That may be a company set up last month with nothing else in it.",
    operator: "Say which company signs, who owns it and what else it has borrowed.",
  },
] as const;

const PAGES = {
  lender: {
    title: "Check the record before you lend.",
    lede: `${BRAND} is for people who lend their own money to property operators. Operators record private loans on it, though perhaps not all of them, and you see which were repaid, which were late and whether the lender agrees. Join the list and we will tell you when we open accounts to more investors.`,
    demo: "/demo/investor",
    other: { href: "/early-access/operators", label: "I am a property operator" },
    questions: "Five things to ask an operator",
    sub: "Useful whether or not you ever use this site.",
  },
  operator: {
    title: "Let past lenders confirm you paid them back.",
    lede: `${BRAND} is for property operators who borrow from private investors. You record a loan, your lender confirms it, and you can show the result to the next one. Join the list and we will tell you when we open accounts to more operators.`,
    demo: "/demo/operator",
    other: { href: "/early-access", label: "I am an investor" },
    questions: "Five things an investor will ask you",
    sub: "Have the answers ready before the first meeting.",
  },
} as const;

const DEMO = { lender: PAGES.lender.demo, operator: PAGES.operator.demo } as const;

const LATE = EXAMPLE_LOANS.find((l) => l.ref === "L11")!;

type JoinProps = {
  side?: ListSide;
  /** Ask which side they are on inside the form, for a page that speaks to both. */
  choose?: boolean;
  /** Off where the page carries the warning itself. */
  risk?: boolean;
  /** Off where the page shows EmailNotice itself. That page must link to it from beside the form. */
  notice?: boolean;
};

/** Who is answerable for the address and what happens to it. Shown only while the list is open. */
export async function EmailNotice({ className }: { className?: string }) {
  const owner = await openList();
  if (!owner) return null;
  return (
    <details id={NOTICE_ID} className={cx("fold scroll-mt-6 text-sm", className)}>
      <summary>Who holds your email address, and how we use it</summary>
      <dl className="mt-2 grid max-w-[44rem] gap-3 border-t border-line pt-4 text-ink-700">
        {listNotice(owner).map((n) => (
          <div key={n.t}>
            <dt className="font-semibold text-ink-900">{n.t}</dt>
            <dd className="mt-0.5 break-words">{n.d}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

export async function Join({ side, choose, risk = side !== "operator", notice = true }: JoinProps) {
  const owner = await openList();
  const demo = side ? DEMO[side] : "/demo";
  if (!owner) {
    return (
      <div>
        <h2 className="text-lg font-semibold text-ink-900">The email list is not open yet</h2>
        <p className="mt-2 text-ink-600">We are not collecting email addresses at the moment. You can try the whole site with example people, without giving us yours.</p>
        <Link href={demo} className={buttonClass("primary", "lg", "mt-5")}>
          Try the demo
        </Link>
      </div>
    );
  }
  return (
    <>
      <EmailListForm side={side} choose={choose} demo={demo} />
      {risk && <p className="mt-4 text-sm text-ink-700">Capital at risk. You can lose some or all of the money you lend.</p>}
      {notice && <EmailNotice className="mt-4" />}
    </>
  );
}

export const JoinLoading = () => <div className="h-44 animate-pulse rounded-[var(--radius-card)] bg-ink-100" role="status" aria-label="Loading the form" />;

/** One line from the fictional loan book: the late one, since that is the one people hide. */
function LateLoan() {
  return (
    <figure>
      <div className="rounded-[var(--radius-card)] border border-line bg-white p-6 shadow-[var(--shadow-lift)] sm:p-8">
        <div className="flex items-start justify-between gap-6">
          <div>
            <p className="text-xl font-semibold leading-snug text-ink-900">{LATE.project}</p>
            <p className="num mt-1 text-ink-600">{formatPounds(LATE.amountPounds)}</p>
          </div>
          <TwoKeys op inv size="lg" />
        </div>
        <dl className="mt-6 divide-y divide-line border-y border-line">
          {[
            ["Due back", formatDate(LATE.due)],
            ["The operator says", "Repaid, about a month late"],
            ["The lender says", "Repaid, about a month late"],
          ].map(([t, d]) => (
            <div key={t} className="flex flex-wrap justify-between gap-x-6 gap-y-0.5 py-3.5">
              <dt className="text-ink-600">{t}</dt>
              <dd className={d.includes("late") ? "font-semibold text-amber-700" : "num font-semibold text-ink-900"}>{d}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-5 text-ink-700">Both sides confirmed it was late. It stays on the operator&rsquo;s record, and neither of them can take it off.</p>
      </div>
      <figcaption className="mt-3 text-sm text-ink-600">Demonstration loan to {EXAMPLE_OPERATOR.name}, a fictional operator.</figcaption>
    </figure>
  );
}

/** The page we send people to from a post or an advert: one form, then something useful. */
export function EarlyAccess({ side }: { side: ListSide }) {
  const page = PAGES[side];
  return (
    <PublicPage>
      <section className="wrap grid gap-x-16 gap-y-12 pb-14 pt-9 lg:grid-cols-[1fr_1.05fr] lg:items-start lg:pb-24 lg:pt-20">
        <div>
          <h1 className="max-w-[15ch] font-display text-[2.4rem] leading-[1.03] text-ink-900 sm:text-[3.4rem]">{page.title}</h1>
          <p className="mt-5 max-w-[34rem] text-lg leading-relaxed text-ink-600">{page.lede}</p>
          <div className="mt-7 max-w-[28rem]">
            <Suspense fallback={<JoinLoading />}>
              <Join side={side} />
            </Suspense>
          </div>
          <p className="mt-6">
            <Link href={page.other.href} className="font-medium text-ink-900 underline decoration-ink-300 underline-offset-4 hover:decoration-ink-900">
              {page.other.label}
            </Link>
          </p>
        </div>
        <LateLoan />
      </section>

      <section aria-labelledby="h-ask" className="border-t border-line bg-paper py-12 lg:py-20">
        <div className="wrap">
          <PageH2 id="h-ask" sub={page.sub}>
            {page.questions}
          </PageH2>
          <Rows items={QUESTIONS.map((q) => ({ t: q.t, d: q[side] }))} />
          <p className="mt-8 max-w-3xl text-ink-700">
            This is general information, not advice. {side === "lender" ? "You can lose some or all of the money you lend, and a good record does not mean the next loan will be repaid. Get" : "Investors can lose some or all of the money they lend. Get"} independent legal and financial advice before {side === "lender" ? "lending" : "borrowing"}. We never hold or move money, and we do not introduce people to each other yet: that waits for specialist regulatory advice.
          </p>
        </div>
      </section>
    </PublicPage>
  );
}

async function OpenLink({ side, closed }: { side: ListSide; closed: React.ReactNode }) {
  if (!(await openList())) return closed;
  return (
    <p className="mt-4 text-ink-700">
      No invitation?{" "}
      <Link href={side === "lender" ? "/early-access" : "/early-access/operators"} className="font-semibold text-ink-900 underline decoration-ink-300 underline-offset-4 hover:decoration-ink-900">
        Join the email list
      </Link>
    </p>
  );
}

/** The way to the list from other pages. Shows `closed` while nobody can join. */
export function EmailListLink({ side = "lender", closed = null }: { side?: ListSide; closed?: React.ReactNode }) {
  return (
    <Suspense fallback={closed}>
      <OpenLink side={side} closed={closed} />
    </Suspense>
  );
}
