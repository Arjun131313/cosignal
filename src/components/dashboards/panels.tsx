"use client";

import { resetFollowUp } from "./follow-up-store";
import { AboutProject } from "@/components/market/about-project";
import Link from "next/link";
import { useState } from "react";
import { CheckCircle2, CircleAlert, MessageSquareReply } from "lucide-react";
import { ExplainButton } from "@/components/explain-button";
import { DemoActionButton } from "@/components/market/actions";
import { KeysMini, Kpi } from "@/components/market/dashboard";
import { Avatar, Stars, Tag } from "@/components/market/primitives";
import { cx } from "@/components/ui";
import { formatDate, formatPounds } from "@/lib/format";
import {
  answerEnquiry,
  awaitingInvestor,
  confirmMilestone,
  correctUpdate,
  disputeMilestone,
  disputeProblem,
  latestPercent,
  markRead,
  milestonesFor,
  postUpdate,
  queryUpdate,
  CHALLENGE_GROUNDS,
  challengeProblem,
  challengeReview,
  replyToReview,
  reviewProblem,
  reviewableLoans,
  updateProblem,
  writeReview,
  type SiteUpdate,
} from "@/lib/dashboards";
import { INVESTOR_LOANS, OPERATOR_ENQUIRIES, developmentBySlug, developmentsFor, operatorBySlug, type DemoLoan } from "@/lib/marketplace";
import { resetDash, setDash, today, useDash } from "./store";

const FIELD = "mt-1 w-full max-w-[65ch] rounded-lg border border-line p-3 text-sm";
const LINK_BTN =
  "inline-flex min-h-8 items-center rounded-lg bg-white px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ring-line transition-colors hover:ring-ink-300";

/* ------------------------------------------------------------------ */
/* Shared                                                              */
/* ------------------------------------------------------------------ */

export function ResetDemo() {
  const [done, setDone] = useState(false);
  return (
    <p className="text-xs text-ink-500">
      Everything you do on these two dashboards is kept in this browser only.{" "}
      <button
        type="button"
        className="underline underline-offset-2 hover:text-ink-900"
        onClick={() => {
          resetDash();
          resetFollowUp();
          setDone(true);
        }}
      >
        Start the dashboards again
      </button>{" "}
      This resets the demonstration only. On the real service, disputes, delays and reviews can never be removed.
      {done && <span role="status"> Done: back to the starting position.</span>}
    </p>
  );
}

function Note({ id, label, value, onChange, rows = 3 }: { id: string; label: string; value: string; onChange: (v: string) => void; rows?: number }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-ink-900">
        {label}
      </label>
      <textarea id={id} value={value} onChange={(e) => onChange(e.target.value)} rows={rows} className={FIELD} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Investor: portfolio with two-key milestones                         */
/* ------------------------------------------------------------------ */

export function AwaitingKpi() {
  const s = useDash();
  const n = INVESTOR_LOANS.filter((l) => l.status !== "Repaid" && awaitingInvestor(l, s)).length;
  return <Kpi label="Waiting for you" value={String(n)} note={n === 1 ? "step to confirm" : "steps to confirm"} tone={n ? "warn" : undefined} />;
}

/** Today's answer beside an old entry. The entry says what happened; only this line changes. */
export function ActivityAnswer({ loanId, label }: { loanId: string; label: string }) {
  const s = useDash();
  const loan = INVESTOR_LOANS.find((l) => l.id === loanId)!;
  const m = milestonesFor(loan, s).find((x) => x.label === label)!;
  const at = s.investorKeys[`${loanId}:${label}`]?.at;
  return (
    <span className={cx("block text-xs font-semibold", m.disputed ? "text-rust-700" : m.inv ? "text-signal-700" : "text-amber-700")} data-testid="activity-answer">
      {m.disputed ? `You disputed it${at ? ` on ${formatDate(at)}` : ""}.` : m.inv ? `You confirmed it too${at ? ` on ${formatDate(at)}` : ""}.` : "You have not answered yet."}
    </span>
  );
}

const DAY = 86_400_000;

/** Only things the investor can act on now. Each one goes away once it is dealt with. */
export function ActionList({ asAt }: { asAt: string }) {
  const s = useDash();
  const live = INVESTOR_LOANS.filter((l) => l.status !== "Repaid");
  const steps = live.flatMap((l) => {
    const m = awaitingInvestor(l, s);
    return m ? [{ key: l.id, href: "#portfolio", text: `Answer “${m.label}” on ${developmentBySlug(l.developmentSlug)!.title.toLowerCase().replace("hmo", "HMO")}` }] : [];
  });
  const due = live
    .map((l) => ({ l, days: Math.round((Date.parse(l.due) - Date.parse(asAt)) / DAY) }))
    .filter((x) => x.days <= 90)
    .map(({ l, days }) => ({ key: `due-${l.id}`, href: "#calendar", text: `${formatPounds(l.capital)} is due back in ${days} days, on ${formatDate(l.due)}` }));
  const reviews = reviewableLoans(INVESTOR_LOANS, s).length;
  const items = [...steps, ...due, ...(reviews ? [{ key: "reviews", href: "#reviews", text: `${reviews} repaid ${reviews === 1 ? "loan is" : "loans are"} waiting for your review` }] : [])];
  if (!items.length) return <p className="text-sm text-ink-700">Nothing needs you right now.</p>;
  return (
    <ul className="divide-y divide-line text-sm" data-testid="action-list">
      {items.map((i) => (
        <li key={i.key} className="py-2">
          <a href={i.href} className="font-medium text-ink-900 hover:underline">
            {i.text}
          </a>
        </li>
      ))}
    </ul>
  );
}

export function InvestorPortfolio() {
  const s = useDash();
  return (
    <table className="w-full text-sm">
      <caption className="sr-only">Your loans</caption>
      <thead className="text-left text-xs text-ink-600 max-md:sr-only">
        <tr className="border-b border-line">
          <th className="py-2 pr-3 font-medium">Development</th>
          <th className="py-2 pr-3 font-medium">Capital lent</th>
          <th className="py-2 pr-3 font-medium">Due</th>
          <th className="py-2 pr-3 font-medium">Steps</th>
          <th className="py-2 font-medium">Status</th>
        </tr>
      </thead>
      <tbody>
        {INVESTOR_LOANS.map((l) => {
          const d = developmentBySlug(l.developmentSlug)!;
          const o = operatorBySlug(l.operatorSlug)!;
          const ms = milestonesFor(l, s);
          const both = ms.filter((x) => x.op && x.inv).length;
          const disputed = ms.filter((x) => x.disputed);
          return (
            <tr
              key={l.id}
              className="border-b border-line/70 align-top last:border-b-0 max-md:grid max-md:grid-cols-[1fr_auto] max-md:gap-x-4 max-md:gap-y-2 max-md:py-4 max-md:first:pt-0"
              data-testid={`loan-${l.id}`}
            >
              <td className="md:py-3.5 md:pr-3">
                <Link href={`/marketplace/developments/${d.slug}`} className="font-medium text-ink-900 hover:underline">
                  {d.title}
                </Link>
                <span className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-600">
                  <Avatar operator={o} size={16} /> {o.company}
                </span>
              </td>
              <td className="num font-semibold max-md:text-right md:py-3.5 md:pr-3">{formatPounds(l.capital)}</td>
              <td className="whitespace-nowrap text-ink-700 max-md:order-2 md:py-3.5 md:pr-3">
                <span className="md:hidden">Due </span>
                {formatDate(l.due)}
              </td>
              <td className="max-md:order-4 max-md:col-span-2 md:py-3.5 md:pr-3">
                <span className="flex items-center gap-1.5">
                  {ms.map((x) =>
                    x.disputed ? (
                      <span key={x.label} className="inline-flex items-center gap-px overflow-hidden rounded-full" title="Disputed">
                        <span className="h-2 w-3 bg-rust-600" aria-hidden="true" />
                        <span className="h-2 w-3 bg-rust-600" aria-hidden="true" />
                        <span className="sr-only">Disputed</span>
                      </span>
                    ) : (
                      <KeysMini key={x.label} op={x.op} inv={x.inv} />
                    ),
                  )}
                </span>
                <span className="text-xs text-ink-500">
                  {both} of {ms.length} confirmed by both
                </span>
                {disputed.map((x) => (
                  <span key={x.label} className="mt-1 block text-xs font-semibold text-rust-700">
                    You disputed &ldquo;{x.label}&rdquo;. This stays on the record.
                  </span>
                ))}
                <MilestoneAnswer loan={l} />
              </td>
              <td className="max-md:order-3 max-md:text-right md:py-3.5">
                <Tag tone={l.status === "Repaid" ? "good" : l.status === "Due soon" ? "warn" : "plain"}>{l.status}</Tag>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function MilestoneAnswer({ loan }: { loan: DemoLoan }) {
  const s = useDash();
  const [disputing, setDisputing] = useState(false);
  const [reason, setReason] = useState("");
  const pending = awaitingInvestor(loan, s);
  if (!pending) return null;
  const o = operatorBySlug(loan.operatorSlug)!;
  return (
    <div className="mt-2 max-w-sm rounded-lg border border-amber-600/30 bg-amber-50 p-2.5 text-xs text-ink-800">
      <p>
        {o.company} says &ldquo;{pending.label}&rdquo; has happened. Does that match what you know?
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          className={"inline-flex min-h-8 items-center rounded-lg bg-ink-900 px-2.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-ink-800"}
          onClick={() => setDash((st) => confirmMilestone(st, loan, pending.label, today()))}
        >
          Confirm &ldquo;{pending.label}&rdquo;
        </button>
        <button type="button" className={cx(LINK_BTN, "text-rust-700")} onClick={() => setDisputing((v) => !v)} aria-expanded={disputing}>
          Dispute it
        </button>
      </div>
      {disputing && (
        <div className="mt-3 space-y-2">
          <Note id={`dispute-${loan.id}`} label="What does not match?" value={reason} onChange={setReason} rows={2} />
          <p className="text-ink-600">A dispute is permanent and both sides see it. It is not an accusation: it records that you disagree.</p>
          <ExplainButton
            variant="secondary"
            missing={disputeProblem(reason)}
            onClick={() => setDash((st) => disputeMilestone(st, loan, pending.label, reason, today()))}
          >
            Record the dispute
          </ExplainButton>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Investor: construction updates from the operator                    */
/* ------------------------------------------------------------------ */

export function InvestorUpdates({ children }: { children: React.ReactNode }) {
  const s = useDash();
  const mine = new Set(INVESTOR_LOANS.filter((l) => l.status !== "Repaid").map((l) => l.developmentSlug));
  const updates = s.updates.filter((u) => mine.has(u.developmentSlug)).sort((a, b) => b.id.localeCompare(a.id, undefined, { numeric: true }));
  return (
    <div className="space-y-4">
      {updates.length > 0 && (
        <ul className="space-y-3" aria-label="New construction updates">
          {updates.map((u) => (
            <InvestorUpdate key={u.id} u={u} />
          ))}
        </ul>
      )}
      {children}
    </div>
  );
}

function InvestorUpdate({ u }: { u: SiteUpdate }) {
  const [asking, setAsking] = useState(false);
  const [q, setQ] = useState("");
  const d = developmentBySlug(u.developmentSlug);
  return (
    <li className="rounded-lg border border-line p-3 text-sm" data-testid="investor-update">
      <p className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium text-ink-900">
          {d?.title}: operator reports {u.percent}% complete (self-reported)
        </span>
        <span className="text-xs text-ink-500">{formatDate(u.date)}</span>
      </p>
      <p className="mt-1 text-ink-800">{u.text}</p>
      {u.delayMonths > 0 && (
        <p className="mt-1 text-xs font-semibold text-amber-700">
          Operator reports a delay of {u.delayMonths} {u.delayMonths === 1 ? "month" : "months"}.
        </p>
      )}
      {u.corrections.map((c) => (
        <p key={c.date + c.text} className="mt-1 border-l-2 border-ink-200 pl-2 text-xs text-ink-700">
          Correction, {formatDate(c.date)}: {c.text}
        </p>
      ))}
      {u.query ? (
        <p className="mt-2 text-xs text-ink-600">
          You asked: &ldquo;{u.query.text}&rdquo;. In this demonstration, your question appears on the operator dashboard in this browser only.
        </p>
      ) : (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {u.readByInvestor ? (
            <span className="inline-flex items-center gap-1 text-xs text-ink-600">
              <CheckCircle2 size={13} aria-hidden="true" /> Marked as read
            </span>
          ) : (
            <button type="button" className={cx(LINK_BTN, "text-ink-800")} onClick={() => setDash((s) => markRead(s, u.id))}>
              Mark as read
            </button>
          )}
          <button type="button" className={cx(LINK_BTN, "text-ink-800")} onClick={() => setAsking((v) => !v)} aria-expanded={asking}>
            Ask a question about this update
          </button>
        </div>
      )}
      {asking && !u.query && (
        <div className="mt-3 space-y-2">
          <Note id={`q-${u.id}`} label="Your question" value={q} onChange={setQ} rows={2} />
          <ExplainButton
            variant="secondary"
            missing={q.trim().length < 10 ? "Write your question in a sentence (at least 10 characters)." : null}
            onClick={() => setDash((s) => queryUpdate(s, u.id, q, today()))}
          >
            Send the question
          </ExplainButton>
        </div>
      )}
    </li>
  );
}

/* ------------------------------------------------------------------ */
/* Investor: reviews                                                   */
/* ------------------------------------------------------------------ */

export function InvestorReviews() {
  const s = useDash();
  const can = reviewableLoans(INVESTOR_LOANS, s);
  const [loanId, setLoanId] = useState("");
  const [rating, setRating] = useState(0);
  const [text, setText] = useState("");
  const chosen = can.find((l) => l.id === loanId) ?? can[0];
  const written = s.reviews;

  return (
    <div className="space-y-5">
      {written.length > 0 && (
        <ul className="space-y-3" aria-label="Reviews you have written">
          {written.map((r) => {
            const o = operatorBySlug(r.operatorSlug);
            const reply = s.replies[r.id];
            return (
              <li key={r.id} className="rounded-lg border border-line p-3 text-sm" data-testid="written-review">
                <p className="flex items-center justify-between gap-2">
                  <span className="font-medium text-ink-900">{o?.company}</span>
                  <Stars value={r.rating} />
                </p>
                <p className="mt-1 text-ink-800">{r.text}</p>
                <p className="mt-1 text-xs text-ink-500">Published {formatDate(r.date)}. Reviews cannot be edited or deleted.</p>
                {reply && (
                  <p className="mt-2 border-l-2 border-ink-200 pl-2 text-xs text-ink-700">
                    Reply from {o?.company}: {reply.text}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {chosen ? (
        <div className="space-y-3">
          <p className="text-sm text-ink-700">
            {can.length === 1 ? "1 repaid loan is" : `${can.length} repaid loans are`} waiting for your review. Only loans repaid and confirmed by both of you
            can be reviewed.
          </p>
          <div>
            <label htmlFor="review-loan" className="block text-sm font-medium text-ink-900">
              Loan
            </label>
            <select
              id="review-loan"
              value={chosen.id}
              onChange={(e) => setLoanId(e.target.value)}
              className="control mt-1 max-w-md"
            >
              {can.map((l) => (
                <option key={l.id} value={l.id}>
                  {operatorBySlug(l.operatorSlug)?.company}: {developmentBySlug(l.developmentSlug)?.title}
                </option>
              ))}
            </select>
          </div>
          <fieldset>
            <legend className="text-sm font-medium text-ink-900">Rating</legend>
            <div className="mt-1 flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <label
                  key={n}
                  className={cx(
                    "grid h-9 w-9 cursor-pointer place-items-center rounded-lg text-sm ring-1 ring-inset",
                    rating === n ? "bg-ink-900 text-white ring-ink-900" : "ring-ink-200 hover:ring-ink-400",
                  )}
                >
                  <input type="radio" name="review-rating" value={n} checked={rating === n} onChange={() => setRating(n)} className="sr-only" />
                  {n}
                  <span className="sr-only"> {n === 1 ? "star" : "stars"}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <Note id="review-text" label="How did the loan go?" value={text} onChange={setText} />
          <p className="max-w-[65ch] text-xs text-ink-600">
            Describe communication, progress and repayment. Do not mention rates or what you earned. Once published, a review cannot be edited or deleted.
          </p>
          <ExplainButton
            missing={reviewProblem(rating, text)}
            onClick={() => {
              setDash((st) => writeReview(st, INVESTOR_LOANS, chosen.id, rating, text, today()));
              setRating(0);
              setText("");
              setLoanId("");
            }}
          >
            Publish the review
          </ExplainButton>
        </div>
      ) : (
        <p className="text-sm text-ink-700">No repaid loans are waiting for a review.</p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Operator: enquiries                                                 */
/* ------------------------------------------------------------------ */

export function OpenEnquiriesKpi() {
  const s = useDash();
  const open = OPERATOR_ENQUIRIES.filter((e) => !s.enquiries[e.id]).length;
  return <Kpi label="Open enquiries" value={String(open)} note="on the Sneinton HMO" tone={open ? "warn" : undefined} />;
}

export function OperatorEnquiries() {
  return (
    <ul className="space-y-3">
      {OPERATOR_ENQUIRIES.map((e) => (
        <Enquiry key={e.id} id={e.id} />
      ))}
    </ul>
  );
}

function Enquiry({ id }: { id: string }) {
  const s = useDash();
  const e = OPERATOR_ENQUIRIES.find((x) => x.id === id)!;
  const done = s.enquiries[id];
  const [replying, setReplying] = useState(false);
  const [text, setText] = useState("");
  return (
    <li className="rounded-lg border border-line p-3 text-sm" data-testid={`enquiry-${id}`}>
      <p className="flex items-center justify-between gap-2">
        <span className="font-medium text-ink-900">Investor {e.investorRef}</span>
        <span className="text-xs text-ink-500">{formatDate(e.date)}</span>
      </p>
      <p className="text-xs text-ink-500">{e.checks[0].toUpperCase() + e.checks.slice(1)} (simulated)</p>
      <AboutProject slug={e.developmentSlug} />
      <p className="mt-1 text-ink-700">{e.note}</p>
      {done ? (
        <p className="mt-2 text-xs text-ink-700" role="status">
          {done.status === "replied" ? (
            <>
              You replied on {formatDate(done.at)}: &ldquo;{done.reply}&rdquo;
            </>
          ) : (
            <>Declined on {formatDate(done.at)}. In the demonstration nothing is sent. A real investor would see &ldquo;declined&rdquo;, with no reason.</>
          )}
        </p>
      ) : (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button type="button" className={cx(LINK_BTN, "text-ink-900")} onClick={() => setReplying((v) => !v)} aria-expanded={replying}>
            Reply
          </button>
          <DemoActionButton
            what="Inviting an investor to an introduction"
            className={cx(LINK_BTN, "text-brick-600")}
            simulate={{ href: `/demo/introductions?invite=${e.investorRef}`, label: "Try it in the introductions simulation" }}
          >
            Invite to an introduction
          </DemoActionButton>
          <button type="button" className={cx(LINK_BTN, "text-ink-600")} onClick={() => setDash((st) => answerEnquiry(st, id, "declined", today()))}>
            Decline politely
          </button>
        </div>
      )}
      {replying && !done && (
        <div className="mt-3 space-y-2">
          <Note id={`reply-${id}`} label="Your reply" value={text} onChange={setText} rows={2} />
          <p className="text-xs text-ink-600">
            Answer the question. Do not mention rates or returns. Terms are never set or agreed on this site, and introductions are not open to real users.
          </p>
          <ExplainButton
            variant="secondary"
            missing={text.trim().length < 10 ? "Write a reply of at least 10 characters." : null}
            onClick={() => setDash((st) => answerEnquiry(st, id, "replied", today(), text))}
          >
            Send the reply
          </ExplainButton>
        </div>
      )}
    </li>
  );
}

/* ------------------------------------------------------------------ */
/* Operator: construction updates                                      */
/* ------------------------------------------------------------------ */

export function OperatorUpdates({ operatorSlug }: { operatorSlug: string }) {
  const s = useDash();
  const devs = developmentsFor(operatorSlug);
  const [slug, setSlug] = useState(devs[0]?.slug ?? "");
  const last = latestPercent(s, slug);
  const [percent, setPercent] = useState<string>("");
  const [text, setText] = useState("");
  const [delay, setDelay] = useState("0");
  const [posted, setPosted] = useState(false);
  const input = { developmentSlug: slug, percent: percent === "" ? NaN : Number(percent), text, delayMonths: Number(delay) };
  const missing = percent === "" ? "Enter how complete the works are, in per cent." : updateProblem(s, input);
  const mine = s.updates.filter((u) => devs.some((d) => d.slug === u.developmentSlug)).sort((a, b) => b.id.localeCompare(a.id, undefined, { numeric: true }));

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="upd-dev" className="block text-sm font-medium text-ink-900">
            Development
          </label>
          <select
            id="upd-dev"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            className="control mt-1"
          >
            {devs.map((d) => (
              <option key={d.slug} value={d.slug}>
                {d.title}
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-ink-600">Last update: {last}% complete.</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="upd-pct" className="block text-sm font-medium text-ink-900">
              Complete now (%)
            </label>
            <input
              id="upd-pct"
              type="number"
              inputMode="numeric"
              min={0}
              max={100}
              value={percent}
              onChange={(e) => setPercent(e.target.value)}
              className="control mt-1"
            />
          </div>
          <div>
            <label htmlFor="upd-delay" className="block text-sm font-medium text-ink-900">
              Delay (months)
            </label>
            <input
              id="upd-delay"
              type="number"
              inputMode="numeric"
              min={0}
              max={36}
              value={delay}
              onChange={(e) => setDelay(e.target.value)}
              className="control mt-1"
            />
          </div>
        </div>
      </div>
      <Note id="upd-text" label="What happened this month" value={text} onChange={setText} />
      <p className="max-w-[65ch] text-xs text-ink-600">
        Investors on the loan see this straight away and can ask a question about it. Once published an update can be corrected, never deleted or edited. Photos
        would be added here; the demonstration does not take uploads.
      </p>
      <ExplainButton
        missing={missing}
        onClick={() => {
          setDash((st) => postUpdate(st, input, today()));
          setPercent("");
          setText("");
          setDelay("0");
          setPosted(true);
        }}
      >
        Publish the update
      </ExplainButton>
      {posted && (
        <p role="status" className="text-sm text-ink-700">
          Published. Switch to the investor view to see it arrive.
        </p>
      )}

      {mine.length > 0 && (
        <ul className="space-y-3" aria-label="Updates you have published">
          {mine.map((u) => (
            <PublishedUpdate key={u.id} u={u} />
          ))}
        </ul>
      )}
    </div>
  );
}

function PublishedUpdate({ u }: { u: SiteUpdate }) {
  const [correcting, setCorrecting] = useState(false);
  const [text, setText] = useState("");
  return (
    <li className="rounded-lg border border-line p-3 text-sm" data-testid="published-update">
      <p className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium text-ink-900">
          {developmentBySlug(u.developmentSlug)?.title}: {u.percent}% complete
        </span>
        <span className="text-xs text-ink-500">{formatDate(u.date)}</span>
      </p>
      <p className="mt-1 text-ink-800">{u.text}</p>
      {u.corrections.map((c) => (
        <p key={c.date + c.text} className="mt-1 border-l-2 border-ink-200 pl-2 text-xs text-ink-700">
          Correction, {formatDate(c.date)}: {c.text}
        </p>
      ))}
      <p className="mt-2 text-xs text-ink-600">
        {u.query ? (
          <span className="inline-flex items-start gap-1 text-amber-700">
            <MessageSquareReply size={13} className="mt-0.5 shrink-0" aria-hidden="true" /> An investor asked: &ldquo;{u.query.text}&rdquo;. Answer in messages.
          </span>
        ) : u.readByInvestor ? (
          "Read by the investor."
        ) : (
          "Not read by the investor yet."
        )}
      </p>
      <button type="button" className={cx(LINK_BTN, "mt-2 text-ink-800")} onClick={() => setCorrecting((v) => !v)} aria-expanded={correcting}>
        Add a correction
      </button>
      {correcting && (
        <div className="mt-3 space-y-2">
          <Note id={`corr-${u.id}`} label="Correction" value={text} onChange={setText} rows={2} />
          <ExplainButton
            variant="secondary"
            missing={text.trim().length < 10 ? "Write the correction in a sentence (at least 10 characters)." : null}
            onClick={() => {
              setDash((s) => correctUpdate(s, u.id, text, today()));
              setText("");
              setCorrecting(false);
            }}
          >
            Add the correction
          </ExplainButton>
        </div>
      )}
    </li>
  );
}

/* ------------------------------------------------------------------ */
/* Operator: reviews and replies                                       */
/* ------------------------------------------------------------------ */

export function OperatorReviews({ operatorSlug }: { operatorSlug: string }) {
  const s = useDash();
  const o = operatorBySlug(operatorSlug)!;
  const seeded = o.reviews.map((r) => ({
    id: r.id,
    author: r.author,
    rating: r.rating,
    date: r.date,
    text: r.text,
    reply: r.reply ? { text: r.reply, date: "" } : s.replies[r.id],
  }));
  const fresh = s.reviews
    .filter((r) => r.operatorSlug === operatorSlug)
    .map((r) => ({
      id: r.id,
      author: `Investor on the ${developmentBySlug(r.developmentSlug)?.title ?? "loan"}`,
      rating: r.rating,
      date: r.date,
      text: r.text,
      reply: s.replies[r.id],
    }));
  const all = [...fresh, ...seeded];
  const avg = all.reduce((t, r) => t + r.rating, 0) / all.length;
  return (
    <div>
      <Stars value={avg} count={all.length} />
      <p className="mt-2 text-sm text-ink-700">You can reply once to each review, and challenge one that is wrong on the facts. You cannot hide or remove one.</p>
      <ul className="mt-4 space-y-3">
        {all.map((r) => (
          <OperatorReview key={r.id} r={r} />
        ))}
      </ul>
    </div>
  );
}

function OperatorReview({ r }: { r: { id: string; author: string; rating: number; date: string; text: string; reply?: { text: string; date: string } } }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  return (
    <li className="rounded-lg border border-line p-3 text-sm" data-testid="operator-review">
      <p className="flex items-center justify-between gap-2">
        <span className="text-xs text-ink-600">
          {r.author}, {formatDate(r.date)}
        </span>
        <Stars value={r.rating} />
      </p>
      <p className="mt-1 text-ink-800">{r.text}</p>
      {r.reply ? (
        <p className="mt-2 border-l-2 border-ink-200 pl-2 text-xs text-ink-700">Your reply: {r.reply.text}</p>
      ) : (
        <>
          <button type="button" className={cx(LINK_BTN, "mt-2 text-ink-800")} onClick={() => setOpen((v) => !v)} aria-expanded={open}>
            Reply to this review
          </button>
          {open && (
            <div className="mt-3 space-y-2">
              <Note id={`rr-${r.id}`} label="Your public reply" value={text} onChange={setText} rows={2} />
              <ExplainButton
                variant="secondary"
                missing={text.trim().length < 10 ? "Write a reply of at least 10 characters." : null}
                onClick={() => setDash((s) => replyToReview(s, r.id, text, today()))}
              >
                Publish the reply
              </ExplainButton>
            </div>
          )}
        </>
      )}
      <Challenge id={r.id} />
    </li>
  );
}

/** Asks staff to look at a review. It stays public, and the challenge shows beside it. */
function Challenge({ id }: { id: string }) {
  const c = useDash().challenges[id];
  const [ground, setGround] = useState("");
  const [evidence, setEvidence] = useState("");
  if (c)
    return (
      <p className="mt-2 border-l-2 border-amber-600 pl-2 text-xs text-ink-700">
        You challenged this on {formatDate(c.at)}: {c.ground.toLowerCase()}. It stays public with your challenge beside it. This is a demonstration, so nobody has been told.
      </p>
    );
  return (
    <details className="fold mt-2">
      <summary>Challenge this review</summary>
      <div className="mt-2 max-w-md space-y-2">
        <label htmlFor={`cg-${id}`} className="block text-sm font-medium text-ink-900">
          What is wrong with it
        </label>
        <select id={`cg-${id}`} className="control" value={ground} onChange={(e) => setGround(e.target.value)}>
          <option value="">Choose a reason</option>
          {CHALLENGE_GROUNDS.map((g) => (
            <option key={g}>{g}</option>
          ))}
        </select>
        <Note id={`ce-${id}`} label="What shows this" value={evidence} onChange={setEvidence} rows={2} />
        <ExplainButton variant="secondary" missing={challengeProblem(ground, evidence)} onClick={() => setDash((s) => challengeReview(s, id, ground, evidence, today()))}>
          Send the challenge (simulated)
        </ExplainButton>
        <p className="text-xs text-ink-600">Disagreeing with an opinion is not a ground. Reply to it instead.</p>
      </div>
    </details>
  );
}

/* ------------------------------------------------------------------ */
/* Operator: what is waiting on investors                              */
/* ------------------------------------------------------------------ */

export function OperatorMilestoneNotice() {
  const s = useDash();
  const loan = INVESTOR_LOANS.find((l) => l.id === "L-1042")!;
  const m = milestonesFor(loan, s).find((x) => x.label === "Works started")!;
  if (m.disputed) {
    const reason = s.investorKeys[`${loan.id}:${m.label}`]?.reason;
    return (
      <li className="flex gap-2 text-rust-700" data-testid="milestone-notice">
        <CircleAlert size={15} className="mt-0.5 shrink-0" aria-hidden="true" /> An investor disputed &ldquo;Works started&rdquo; on the Sneinton HMO: &ldquo;
        {reason}&rdquo;. It now shows as disputed on both records and cannot be removed. Reply in messages.
      </li>
    );
  }
  if (m.inv) {
    return (
      <li className="flex gap-2 text-signal-700" data-testid="milestone-notice">
        <CheckCircle2 size={15} className="mt-0.5 shrink-0" aria-hidden="true" /> &ldquo;Works started&rdquo; on the Sneinton HMO is now confirmed by both
        sides.
      </li>
    );
  }
  return <li data-testid="milestone-notice">You confirmed &ldquo;Works started&rdquo; on the Sneinton HMO. Waiting for one investor to confirm.</li>;
}
