"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { FileText, Lock } from "lucide-react";
import { ExplainButton } from "@/components/explain-button";
import { buttonClass, cx } from "@/components/ui";
import { formatDate, formatPounds } from "@/lib/format";
import {
  answerDocQuestion,
  askAboutDocument,
  docSummary,
  docSummaryText,
  isBelowMinimum,
  loanRefFor,
  midSentence,
  setReviewed,
  DILIGENCE,
  DILIGENCE_ANSWERS,
  CLOSE_REASONS,
  MEETING_KINDS,
  agreeMeeting,
  answerAsk,
  askFirst,
  close,
  pause,
  resume,
  statusText,
  suggestMeeting,
  waitingOn,
  developmentFor,
  documentsFor,
  investorShownToOperator,
  isOpen,
  openDocument,
  openingNote,
  recordTerms,
  respond,
  scriptedReply,
  sendMessage,
  setDiligence,
  startIntroduction,
  stepsFor,
  withdraw,
  type DiligenceAnswer,
  type DocQuestion,
  type MeetingKind,
  type Introduction,
  type Result,
  type Side,
} from "@/lib/introductions";
import { DEVELOPMENTS, fundingLedger, operatorBySlug, securityShort, type Development, type Evidence } from "@/lib/marketplace";
import { INVESTOR_PROFILES } from "@/lib/marketplace/investors";
import { replaceIntro, resetIntros, setIntros, today, useIntros } from "./store";

/** The demonstration operator the visitor plays on the operator side. */
const DEMO_OPERATOR = "fernhollow";

/** Who supplied each document. We never say the contents are right. */
const DOC_SOURCE: Record<Evidence, string> = {
  verified: "Staff matched it to its source (simulated); contents not checked by us.",
  both: "Supplied by the operator and acknowledged by investors on earlier loans.",
  self: "Supplied by the operator.",
};

const reason = (r: Result) => (r.ok ? null : r.reason);

export function IntroductionsApp() {
  const params = useSearchParams();
  const router = useRouter();
  const { intros, side } = useIntros();
  const start = params.get("start");
  const invite = params.get("invite");
  const id = params.get("id");
  const as = params.get("as");
  useEffect(() => {
    if (as === "operator" || invite) setIntros((s) => (s.side === "operator" ? s : { ...s, side: "operator" }));
    else if (start) setIntros((s) => (s.side === "investor" ? s : { ...s, side: "investor" }));
  }, [as, invite, start]);

  // Investor side: only your own introductions. Operator side: you play the operator of each listing
  // (Fernhollow Homes is your own company), so you can answer your own requests too.
  const visible = intros.filter((i) => (side === "investor" ? i.investorRef === "YOU" : i.operatorSlug === DEMO_OPERATOR || i.investorRef === "YOU"));

  // A room opens only if it is one of yours on the side you are playing.
  const current = visible.find((i) => i.id === id) ?? null;

  const go = (next: string | null) => router.replace(next ? `/demo/introductions?id=${next}` : "/demo/introductions", { scroll: false });

  return (
    <div className="grid gap-8">
      <SideSwitch side={side} />

      {start && <StartAsInvestor key={start} slug={start} onDone={go} />}
      {invite && <StartAsOperator key={invite} investorRef={invite} onDone={go} />}

      <div className="grid gap-8 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <nav aria-label="Introductions" className="min-w-0">
          <h2 className="font-semibold text-ink-900">{side === "investor" ? "Your introductions" : "Introductions for your listings"}</h2>
          {visible.length === 0 ? (
            <p className="mt-3 text-sm text-ink-600">
              None yet.{" "}
              <Link href="/marketplace" className="font-semibold text-ink-900 underline underline-offset-2">
                Find a development
              </Link>{" "}
              and choose Express interest.
            </p>
          ) : (
            <ul className="mt-3 border-b border-line">
              {visible.map((i) => {
                const d = developmentFor(i);
                return (
                  <li key={i.id} className="border-t border-line">
                    <Link
                      href={`/demo/introductions?id=${i.id}`}
                      scroll={false}
                      aria-current={i.id === id ? "page" : undefined}
                      className={cx("block py-3 pl-3 pr-2 text-sm", i.id === id ? "border-l-2 border-ink-900 bg-white" : "border-l-2 border-transparent hover:bg-white")}
                    >
                      <span className="block font-medium text-ink-900">{d?.title ?? i.developmentSlug}</span>
                      <span className="block text-ink-600">
                        {i.id}, {statusText(i).toLowerCase()}
                      </span>
                      {waitingOn(i) === side && <span className="block font-medium text-amber-700">Your turn</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          <button type="button" onClick={() => { resetIntros(); go(null); }} className="mt-4 text-sm text-ink-600 underline underline-offset-2 hover:text-ink-900">
            Reset the simulation
          </button>
        </nav>

        <div className="min-w-0">
          {current ? (
            <Room key={current.id} intro={current} side={side} />
          ) : (
            <div className="border border-dashed border-ink-300 bg-white p-6 text-sm text-ink-700">
              <p className="font-semibold text-ink-900">Choose an introduction, or start one.</p>
              <p className="mt-2 max-w-[60ch]">
                As an investor, open any development seeking capital and press Express interest. As an operator, browse the{" "}
                <Link href="/marketplace/investors" className="font-semibold text-ink-900 underline underline-offset-2">
                  investor profiles
                </Link>{" "}
                and invite one. A fictional investor has already asked about one of your listings: switch to the operator side to answer.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function SideSwitch({ side }: { side: Side }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-y border-line py-3">
      <p className="text-sm text-ink-700" id="side-label">
        You are acting as
      </p>
      <div role="group" aria-labelledby="side-label" className="flex rounded-md bg-white p-1 ring-1 ring-line">
        {(["investor", "operator"] as Side[]).map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={side === s}
            onClick={() => setIntros((x) => ({ ...x, side: s }))}
            className={cx("rounded px-3 py-1.5 text-sm font-semibold", side === s ? "bg-ink-900 text-white" : "text-ink-700 hover:text-ink-900")}
          >
            {s === "investor" ? "Capital investor" : "Operator of the listing"}
          </button>
        ))}
      </div>
      <p className="text-sm text-ink-600">Switch to play the other side. As the operator you answer for each listing; Fernhollow Homes is your own company. Everything stays in this browser.</p>
    </div>
  );
}

/** The note names a project, so choosing another one rewrites it, unless the visitor has written their own. */
const noteFor = (note: string, side: Side, from: Development | undefined, to: Development | undefined) => (to && (!from || note === openingNote(side, from)) ? openingNote(side, to) : note);

function StartAsInvestor({ slug: first, onDone }: { slug: string; onDone: (id: string) => void }) {
  const [slug, setSlug] = useState(first);
  const dev = DEVELOPMENTS.find((d) => d.slug === slug);
  // An operator can have several projects open. The request must be about one of them.
  const open = DEVELOPMENTS.filter((d) => d.operatorSlug === dev?.operatorSlug && d.status === "Seeking capital");
  const { intros, next } = useIntros();
  const [note, setNote] = useState(() => (dev ? openingNote("investor", dev) : ""));
  if (!dev) return <p className="text-sm text-rust-700">We could not find that development.</p>;
  const op = operatorBySlug(dev.operatorSlug);
  const id = `INT-${next}`;
  const attempt = startIntroduction({ id, dev, investorRef: "YOU", startedBy: "investor", note, now: today(), existing: intros });
  return (
    <section aria-labelledby="h-start" className="border border-ink-900 bg-white p-5">
      <h2 id="h-start" className="font-display text-xl text-ink-900">
        Ask {op?.company ?? "the operator"} for an introduction
      </h2>
      <p className="mt-1 text-sm text-ink-700">
        About <Link href={`/marketplace/developments/${dev.slug}`} className="font-semibold underline underline-offset-2">{dev.title}</Link>, {dev.place.town}. Still seeking{" "}
        {formatPounds(fundingLedger(dev).stillSought ?? dev.fundingRequired)}, {securityShort(dev.security)}.
      </p>
      {open.length > 1 && open.some((d) => d.slug === slug) && (
        <>
          <label htmlFor="intro-dev" className="mt-4 block text-sm font-medium text-ink-900">
            Which project
          </label>
          <select
            id="intro-dev"
            value={slug}
            onChange={(e) => {
              setNote(noteFor(note, "investor", dev, open.find((d) => d.slug === e.target.value)));
              setSlug(e.target.value);
            }}
            className="control mt-1"
          >
            {open.map((d) => (
              <option key={d.slug} value={d.slug}>
                {d.title}, {d.place.town}
              </option>
            ))}
          </select>
        </>
      )}
      <label htmlFor="intro-note" className="mt-4 block text-sm font-medium text-ink-900">
        Your note to the operator
      </label>
      <textarea id="intro-note" value={note} onChange={(e) => setNote(e.target.value)} rows={3} className="mt-1 w-full max-w-[65ch] rounded-md border border-line p-3 text-sm" />
      <p className="mt-2 max-w-[65ch] text-xs text-ink-600">
        The operator sees your note and which of your checks passed. They never see your documents, balances or proof of funds. Asking commits you to
        nothing.
      </p>
      <div className="mt-4">
        <ExplainButton
          missing={reason(attempt)}
          onClick={() => {
            if (!attempt.ok) return;
            setIntros((s) => ({ ...s, intros: [attempt.intro, ...s.intros], next: s.next + 1, side: "investor" }));
            onDone(id);
          }}
        >
          Send the request (simulated)
        </ExplainButton>
      </div>
    </section>
  );
}

function StartAsOperator({ investorRef, onDone }: { investorRef: string; onDone: (id: string) => void }) {
  const profile = INVESTOR_PROFILES.find((p) => p.ref === investorRef);
  const { intros, next } = useIntros();
  const mine = DEVELOPMENTS.filter((d) => d.operatorSlug === DEMO_OPERATOR && d.status === "Seeking capital");
  const [slug, setSlug] = useState(mine[0]?.slug ?? "");
  const dev = mine.find((d) => d.slug === slug);
  const [note, setNote] = useState(() => (dev ? openingNote("operator", dev) : ""));
  if (!profile) return <p className="text-sm text-rust-700">We could not find that investor profile.</p>;
  const id = `INT-${next}`;
  const attempt: Result = dev
    ? startIntroduction({ id, dev, investorRef, startedBy: "operator", note, now: today(), existing: intros })
    : { ok: false, reason: "Choose one of your listings first." };
  return (
    <section aria-labelledby="h-invite" className="border border-ink-900 bg-white p-5">
      <h2 id="h-invite" className="font-display text-xl text-ink-900">
        Invite investor {profile.ref} to an introduction
      </h2>
      <p className="mt-1 text-sm text-ink-700">
        Checks passed: {profile.checksPassed.join(" and ")}. Interested in {profile.strategies.join(", ")}. You will not see their balances or documents.
      </p>
      <label htmlFor="invite-dev" className="mt-4 block text-sm font-medium text-ink-900">
        Which listing
      </label>
      <select id="invite-dev" value={slug} onChange={(e) => {
        setNote(noteFor(note, "operator", dev, mine.find((d) => d.slug === e.target.value)));
        setSlug(e.target.value);
      }} className="control mt-1">
        {mine.map((d) => (
          <option key={d.slug} value={d.slug}>
            {d.title}, {d.place.town}
          </option>
        ))}
      </select>
      <label htmlFor="invite-note" className="mt-4 block text-sm font-medium text-ink-900">
        Your note to the investor
      </label>
      <textarea id="invite-note" value={note} onChange={(e) => setNote(e.target.value)} rows={3} className="mt-1 w-full max-w-[65ch] rounded-md border border-line p-3 text-sm" />
      <p className="mt-2 max-w-[65ch] text-xs text-ink-600">Do not mention rates or returns here. Terms are agreed privately, after both sides accept.</p>
      <div className="mt-4">
        <ExplainButton
          missing={reason(attempt)}
          onClick={() => {
            if (!attempt.ok) return;
            setIntros((s) => ({ ...s, intros: [attempt.intro, ...s.intros], next: s.next + 1, side: "operator" }));
            onDone(id);
          }}
        >
          Send the invitation (simulated)
        </ExplainButton>
      </div>
    </section>
  );
}

function Room({ intro, side }: { intro: Introduction; side: Side }) {
  const dev = developmentFor(intro);
  if (!dev) return <p className="text-sm text-rust-700">This introduction refers to a listing that no longer exists. Reset the simulation to start again.</p>;
  const op = operatorBySlug(intro.operatorSlug);
  const inv = investorShownToOperator(intro.investorRef);
  const steps = stepsFor(intro);
  return (
    <article aria-labelledby="h-room" className="grid gap-8">
      <header className="border-b border-line pb-5">
        <p className="text-sm text-ink-600">
          {intro.id}. Started by {intro.startedBy === "investor" ? "the investor" : "the operator"} on {formatDate(intro.requestedOn)}. Fictional.
        </p>
        <h2 id="h-room" className="mt-1 font-display text-[1.8rem] leading-tight text-ink-900">
          <Link href={`/marketplace/developments/${dev.slug}`} className="hover:underline">
            {dev.title}
          </Link>
        </h2>
        <dl className="mt-3 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-ink-500">Operator</dt>
            <dd className="text-ink-900">{op?.company}</dd>
          </div>
          <div>
            <dt className="text-ink-500">Investor</dt>
            <dd className="text-ink-900">
              {inv.ref}
              {inv.checks.length > 0 && (
                <span className="block text-ink-600">
                  {inv.checks.map((c, n) => (n ? c.toLowerCase() : c)).join(" and ")} checked by a provider (simulated). Not a credit check; no amounts are shared.
                </span>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-ink-500">Status</dt>
            <dd data-testid="intro-status" className="font-semibold text-ink-900">
              {statusText(intro)}
            </dd>
          </div>
        </dl>
        <ol className="mt-5 grid gap-2 text-sm sm:grid-cols-5" aria-label="Progress">
          {steps.map((s, n) => (
            <li key={s.label} className={cx("border-t-2 pt-2", s.done ? "border-signal-600 text-ink-900" : "border-line text-ink-500")}>
              <span className="num mr-1">{n + 1}.</span>
              {s.label}
              <span className="sr-only">{s.done ? " (done)" : " (not yet)"}</span>
            </li>
          ))}
        </ol>
      </header>

      {intro.status === "requested" && <Answer intro={intro} side={side} />}
      {(intro.status === "declined" || intro.status === "withdrawn") && (
        <p className="border-l-2 border-ink-300 pl-4 text-ink-700">
          This introduction was {intro.status} on {formatDate(intro.respondedOn ?? intro.requestedOn)}. Nothing further can happen here. Either side can start a
          new one later.
        </p>
      )}
      {intro.status === "paused" && (
        <section aria-labelledby="h-paused" className="border border-ink-900 bg-white p-5">
          <h3 id="h-paused" className="font-semibold text-ink-900">
            This introduction is paused
          </h3>
          <p className="mt-1 max-w-[65ch] text-sm text-ink-700">Messages and documents are closed for now. Everything already here is kept.</p>
          <button type="button" className={cx(buttonClass("primary"), "mt-4")} onClick={() => { const r = resume(intro, side, today()); if (r.ok) replaceIntro(r.intro); }}>
            Start it again
          </button>
        </section>
      )}
      {intro.status === "closed" && (
        <p className="border-l-2 border-ink-300 pl-4 text-ink-700">This introduction is closed. The record stays here, and either side can start a new one later.</p>
      )}
      {isOpen(intro) && (
        <>
          <MeetingPanel intro={intro} side={side} />
          <div className="grid gap-8 xl:grid-cols-2">
            <Messages intro={intro} side={side} />
            <DocumentRoom intro={intro} side={side} />
          </div>
          <Diligence key={side} intro={intro} side={side} />
          <Terms intro={intro} side={side} dev={dev} />
        </>
      )}
      {!isOpen(intro) && <MessageList messages={intro.messages} />}
      {intro.events.length > 0 && (
        <section aria-labelledby="h-events" className="border-t border-line pt-6">
          <h3 id="h-events" className="font-display text-xl text-ink-900">
            History
          </h3>
          <ol className="mt-2 space-y-1 text-sm text-ink-700">
            {intro.events.map((e, n) => (
              <li key={n}>
                {formatDate(e.at)}: {e.by === "investor" ? "the investor" : "the operator"} {e.text}.
              </li>
            ))}
          </ol>
        </section>
      )}
      {(intro.status === "accepted" || intro.status === "paused") && <EndPanel intro={intro} side={side} />}
    </article>
  );
}

function MeetingPanel({ intro, side }: { intro: Introduction; side: Side }) {
  const [kind, setKind] = useState<MeetingKind>(MEETING_KINDS[0]);
  const [date, setDate] = useState("");
  const attempt = suggestMeeting(intro, side, kind, date, today());
  const m = intro.meeting;
  return (
    <section aria-labelledby="h-meet" data-testid="meeting" className="border-b border-line pb-6">
      <h3 id="h-meet" className="font-display text-xl text-ink-900">
        Meet or visit
      </h3>
      {m && (
        <p className="mt-1 text-sm text-ink-900" role="status">
          {m.kind} on {formatDate(m.date)}. {m.agreed ? "Agreed by both sides." : `Suggested by ${m.by === "investor" ? "the investor" : "the operator"}, not agreed yet.`}
        </p>
      )}
      {m && !m.agreed && m.by !== side && (
        <button type="button" className={cx(buttonClass("primary"), "mt-3")} onClick={() => { const r = agreeMeeting(intro, side, today()); if (r.ok) replaceIntro(r.intro); }}>
          Agree to this date
        </button>
      )}
      <details className="fold mt-2">
        <summary>{m ? "Suggest a different date" : "Suggest a date"}</summary>
        <div className="mt-3 grid gap-4 sm:grid-cols-[14rem_12rem_auto] sm:items-end">
          <div>
            <label htmlFor="m-kind" className="block text-sm font-medium text-ink-900">
              What kind
            </label>
            <select id="m-kind" className="control mt-1" value={kind} onChange={(e) => setKind(e.target.value as MeetingKind)}>
              {MEETING_KINDS.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="m-date" className="block text-sm font-medium text-ink-900">
              Date
            </label>
            <input id="m-date" type="date" className="control mt-1" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <ExplainButton variant="secondary" missing={reason(attempt)} onClick={() => { if (attempt.ok) { replaceIntro(attempt.intro); setDate(""); } }}>
            Suggest this date
          </ExplainButton>
        </div>
      </details>
    </section>
  );
}

function EndPanel({ intro, side }: { intro: Introduction; side: Side }) {
  const [why, setWhy] = useState("");
  const attempt = close(intro, side, why, today());
  return (
    <details className="fold border-t border-line pt-4">
      <summary>{intro.status === "paused" ? "Close this introduction" : "Pause or close this introduction"}</summary>
      <div className="mt-3 grid max-w-xl gap-5 text-sm text-ink-700">
        {intro.status === "accepted" && (
          <div>
            <p>Pausing closes messages and documents until either side starts it again.</p>
            <button type="button" className={cx(buttonClass("secondary"), "mt-2")} onClick={() => { const r = pause(intro, side, today()); if (r.ok) replaceIntro(r.intro); }}>
              Pause
            </button>
          </div>
        )}
        <div>
          <label htmlFor="close-why" className="block font-medium text-ink-900">
            Reason for closing, which the other side will see
          </label>
          <select id="close-why" className="control mb-2 mt-1" value={why} onChange={(e) => setWhy(e.target.value)}>
            <option value="">Choose a reason</option>
            {CLOSE_REASONS.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
          <ExplainButton variant="secondary" missing={reason(attempt)} onClick={() => { if (attempt.ok) replaceIntro(attempt.intro); }}>
            Close the introduction
          </ExplainButton>
        </div>
      </div>
    </details>
  );
}

/** One question before saying yes or no, and its answer. */
function AskBox({ intro, side }: { intro: Introduction; side: Side }) {
  const [text, setText] = useState("");
  const now = today();
  const asked = side !== intro.startedBy;
  const ask = intro.ask;
  if (ask && (ask.answer || asked))
    return (
      <div className="mt-4 border-l-2 border-ink-300 pl-3 text-sm">
        <p className="text-ink-900">{ask.text}</p>
        <p className={cx("mt-1", ask.answer ? "text-ink-700" : "text-amber-700")}>{ask.answer ? `Answered ${formatDate(ask.answer.at)}: ${ask.answer.text}` : `Asked ${formatDate(ask.at)}. Waiting for an answer.`}</p>
      </div>
    );
  if (!ask && !asked) return null;
  const attempt = ask ? answerAsk(intro, side, text, now) : askFirst(intro, side, text, now);
  const form = (
    <div className="mt-3 max-w-xl">
      <label htmlFor="ask-first" className="block text-sm font-medium text-ink-900">
        {ask ? "Your answer" : "Your question"}
      </label>
      <textarea id="ask-first" rows={2} className="control mb-2 mt-1" value={text} onChange={(e) => setText(e.target.value)} />
      <ExplainButton variant="secondary" missing={reason(attempt)} onClick={() => { if (attempt.ok) { replaceIntro(attempt.intro); setText(""); } }}>
        {ask ? "Send the answer" : "Send the question"}
      </ExplainButton>
    </div>
  );
  if (!ask)
    return (
      <details className="fold mt-3">
        <summary>Ask a question first</summary>
        {form}
      </details>
    );
  return (
    <div className="mt-4 border-l-2 border-amber-600 pl-3">
      <p className="text-sm font-medium text-ink-900">They asked before deciding: {ask.text}</p>
      {form}
    </div>
  );
}

function Answer({ intro, side }: { intro: Introduction; side: Side }) {
  const now = today();
  const asked = side !== intro.startedBy;
  if (asked) {
    return (
      <section aria-labelledby="h-answer" className="border border-ink-900 bg-white p-5">
        <h3 id="h-answer" className="font-semibold text-ink-900">
          {side === "operator" ? "An investor would like an introduction" : "An operator has invited you to an introduction"}
        </h3>
        <p className="mt-1 max-w-[65ch] text-sm text-ink-700">
          Accepting opens private messages and the document room. It commits neither side to anything. Declining closes it politely; the other side sees
          only that it was declined.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <ExplainButton missing={reason(respond(intro, side, true, now))} onClick={() => { const r = respond(intro, side, true, now); if (r.ok) replaceIntro(r.intro); }}>
            Accept the introduction
          </ExplainButton>
          <ExplainButton variant="secondary" missing={reason(respond(intro, side, false, now))} onClick={() => { const r = respond(intro, side, false, now); if (r.ok) replaceIntro(r.intro); }}>
            Decline
          </ExplainButton>
        </div>
        <AskBox intro={intro} side={side} />
      </section>
    );
  }
  return (
    <section aria-labelledby="h-wait" className="border border-line bg-white p-5">
      <h3 id="h-wait" className="font-semibold text-ink-900">
        Waiting for {side === "investor" ? "the operator" : "the investor"} to answer
      </h3>
      <p className="mt-1 max-w-[65ch] text-sm text-ink-700">
        Both sides have to accept before anything else opens. In this demonstration you can switch side above and answer as them.
      </p>
      <AskBox intro={intro} side={side} />
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" className={buttonClass("primary")} onClick={() => setIntros((s) => ({ ...s, side: side === "investor" ? "operator" : "investor" }))}>
          Switch side to answer
        </button>
        <ExplainButton variant="secondary" missing={reason(withdraw(intro, side, now))} onClick={() => { const r = withdraw(intro, side, now); if (r.ok) replaceIntro(r.intro); }}>
          Withdraw the request
        </ExplainButton>
      </div>
    </section>
  );
}

function MessageList({ messages }: { messages: Introduction["messages"] }) {
  return (
    <ul className="space-y-3" aria-label="Messages">
      {messages.map((m) => (
        <li key={m.id} className={cx("max-w-[60ch] border-l-2 pl-3", m.from === "investor" ? "border-sky-600" : "border-ink-900")}>
          <p className="text-xs text-ink-500">
            {m.from === "investor" ? "Investor" : "Operator"}, {formatDate(m.at)}
            {m.scripted ? ". Fictional reply" : ""}
          </p>
          <p className="mt-0.5 text-sm text-ink-900">{m.text}</p>
        </li>
      ))}
    </ul>
  );
}

function Messages({ intro, side }: { intro: Introduction; side: Side }) {
  const [text, setText] = useState("");
  const [find, setFind] = useState("");
  const found = intro.messages.filter((m) => m.text.toLowerCase().includes(find.trim().toLowerCase()));
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (pending.current) clearTimeout(pending.current); }, []);
  const attempt = sendMessage(intro, side, text, today());
  return (
    <section aria-labelledby="h-msgs" className="min-w-0">
      <h3 id="h-msgs" className="font-display text-xl text-ink-900">
        Messages
      </h3>
      <p className="mt-1 text-sm text-ink-600">Private to the two sides. Our staff do not read them unless a dispute or review needs it. The other side&rsquo;s replies here are scripted.</p>
      {intro.messages.length > 5 && (
        <>
          <label htmlFor="find-msg" className="mt-3 block text-sm font-medium text-ink-900">
            Search these messages
          </label>
          <input id="find-msg" type="search" className="control mt-1" value={find} onChange={(e) => setFind(e.target.value)} />
        </>
      )}
      <div className="mt-4">
        <MessageList messages={found} />
        {found.length === 0 && <p className="text-sm text-ink-700">No message contains “{find.trim()}”.</p>}
      </div>
      <label htmlFor="msg" className="mt-4 block text-sm font-medium text-ink-900">
        Write to {side === "investor" ? "the operator" : "the investor"}
      </label>
      <textarea id="msg" value={text} onChange={(e) => setText(e.target.value)} rows={3} className="mt-1 w-full rounded-md border border-line p-3 text-sm" />
      <div className="mt-2">
        <ExplainButton
          missing={reason(attempt)}
          onClick={() => {
            if (!attempt.ok) return;
            replaceIntro(attempt.intro);
            setText("");
            const id = attempt.intro.id;
            const from: Side = side === "investor" ? "operator" : "investor";
            // Read the latest state when the reply lands, so nothing done in the meantime is lost.
            pending.current = setTimeout(() => setIntros((s) => ({ ...s, intros: s.intros.map((x) => (x.id === id ? scriptedReply(x, from, today()) : x)) })), 600);
          }}
        >
          Send message
        </ExplainButton>
      </div>
    </section>
  );
}

function DocumentRoom({ intro, side }: { intro: Introduction; side: Side }) {
  const docs = documentsFor(intro);
  const [openDoc, setOpenDoc] = useState<string | null>(null);
  const reads = useMemo(() => new Map(intro.docViews.map((v) => [v.doc, v.at])), [intro.docViews]);
  return (
    <section aria-labelledby="h-docs" className="min-w-0">
      <h3 id="h-docs" className="font-display text-xl text-ink-900">
        Document room
      </h3>
      <p className="mt-1 text-sm font-medium text-ink-900" data-testid="doc-summary" role="status">
        {docSummaryText(docSummary(intro))}
      </p>
      <p className="mt-1 text-sm text-ink-600">
        The operator&rsquo;s documents for this development only. Investors never upload financial documents here, so operators never see them.
      </p>
      <ul className="mt-4 border-b border-line">
        {docs.map((d) => {
          const opened = reads.get(d.name);
          const reviewed = intro.docsReviewed.includes(d.name);
          const shown = openDoc === d.name;
          return (
            <li key={d.name} className="border-t border-line py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex gap-2 text-sm font-medium text-ink-900">
                    <FileText size={15} className="mt-0.5 shrink-0" aria-hidden="true" /> {d.name}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-600">
                    {d.kind}, {d.pages} pages. {DOC_SOURCE[d.evidence]}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-800">
                    {reviewed ? `Marked as reviewed${side === "operator" ? " by the investor" : ""}` : opened ? `Opened${side === "operator" ? " by the investor" : ""} ${formatDate(opened)}, not marked as reviewed` : `Not opened${side === "operator" ? " by the investor" : ""} yet`}
                  </p>
                </div>
                <button
                  type="button"
                  className={cx(buttonClass("secondary", "sm"), "shrink-0")}
                  aria-expanded={shown}
                  onClick={() => {
                    if (shown) return setOpenDoc(null);
                    const res = openDocument(intro, side, d.name, today());
                    if (res.ok) replaceIntro(res.intro);
                    setOpenDoc(d.name);
                  }}
                >
                  {shown ? "Close" : "Open"}
                  <span className="sr-only"> {d.name}</span>
                </button>
              </div>
              {shown && (
                <figure className="mt-3 border border-ink-900 bg-white p-4" aria-label={`Preview of ${d.name}`}>
                  <p className="flex items-center gap-2 text-xs text-ink-600">
                    <Lock size={13} aria-hidden="true" /> Watermarked for {side === "investor" ? "the investor" : "the operator"} in {intro.id}
                  </p>
                  <p className="mt-2 max-w-[60ch] text-sm text-ink-700">
                    Fictional document. In the live service this would be the operator&rsquo;s upload, watermarked with the reader&rsquo;s reference so a copy can be
                    traced. Read it with your own adviser: our labels say who supplied a document, not whether its contents are right.
                  </p>
                  {side === "investor" && (
                    <>
                      <label className="mt-3 flex items-center gap-2 text-sm font-medium text-ink-900">
                        <input
                          type="checkbox"
                          className="h-4 w-4"
                          checked={reviewed}
                          onChange={(e) => {
                            const res = setReviewed(intro, side, d.name, e.target.checked);
                            if (res.ok) replaceIntro(res.intro);
                          }}
                        />
                        I have reviewed this document
                      </label>
                      <AskAboutDoc intro={intro} doc={d.name} />
                    </>
                  )}
                </figure>
              )}
              {intro.docQuestions
                .filter((q) => q.doc === d.name)
                .map((q) => (
                  <DocQuestionRow key={q.id} intro={intro} side={side} q={q} />
                ))}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function AskAboutDoc({ intro, doc }: { intro: Introduction; doc: string }) {
  const [text, setText] = useState("");
  const id = `ask-${doc.replace(/\W+/g, "-")}`;
  const attempt = askAboutDocument(intro, "investor", doc, text, today());
  return (
    <div className="mt-3">
      <label htmlFor={id} className="block text-sm font-medium text-ink-900">
        Question about this document
      </label>
      <textarea id={id} rows={2} value={text} onChange={(e) => setText(e.target.value)} className="control mt-1 mb-2" />
      <ExplainButton
        variant="secondary"
        missing={reason(attempt)}
        onClick={() => {
          if (!attempt.ok) return;
          replaceIntro(attempt.intro);
          setText("");
        }}
      >
        Ask the operator
      </ExplainButton>
    </div>
  );
}

function DocQuestionRow({ intro, side, q }: { intro: Introduction; side: Side; q: DocQuestion }) {
  const [text, setText] = useState("");
  const attempt = answerDocQuestion(intro, side, q.id, text, today());
  return (
    <div className="mt-2 border-l-2 border-ink-200 pl-3 text-sm">
      <p className="text-ink-900">{q.text}</p>
      {q.answer ? (
        <p className="mt-1 text-ink-700">
          Operator, {formatDate(q.answer.at)}: {q.answer.text}
        </p>
      ) : side === "investor" ? (
        <p className="mt-1 text-xs text-amber-700">Asked {formatDate(q.at)}. Waiting for the operator.</p>
      ) : (
        <div className="mt-2">
          <label htmlFor={`ans-${q.id}`} className="block font-medium text-ink-900">
            Your answer
          </label>
          <textarea id={`ans-${q.id}`} rows={2} value={text} onChange={(e) => setText(e.target.value)} className="control mt-1 mb-2" />
          <ExplainButton variant="secondary" missing={reason(attempt)} onClick={() => { if (attempt.ok) replaceIntro(attempt.intro); }}>
            Answer the question
          </ExplainButton>
        </div>
      )}
    </div>
  );
}

function Diligence({ intro, side }: { intro: Introduction; side: Side }) {
  const [blocked, setBlocked] = useState<string | null>(null);
  const docs = docSummary(intro);
  return (
    <section aria-labelledby="h-dd" className="border-t border-line pt-6">
      <h3 id="h-dd" className="font-display text-xl text-ink-900">
        Investor&rsquo;s due diligence
      </h3>
      <p className="mt-1 max-w-[65ch] text-sm text-ink-600">
        The investor&rsquo;s own checklist. We do not assess the project or tell anyone whether to lend, and finishing the list does not make a loan safe.{" "}
        {side === "operator" && "You can see the answers but cannot give them."}
      </p>
      <ul className="mt-4 max-w-3xl divide-y divide-line border-y border-line">
        {DILIGENCE.map((d) => (
          <li key={d.key} className="grid gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_12rem] sm:items-center sm:gap-6">
            <label htmlFor={`dd-${d.key}`} className="text-sm text-ink-900">
              {d.label}
              {d.key === "documents" && intro.diligence.documents === "done" && docs.reviewed < docs.total && (
                <span className="mt-0.5 block text-xs text-amber-700">
                  Only {docs.reviewed} of {docs.total} documents are marked as reviewed above.
                </span>
              )}
            </label>
            <select
              id={`dd-${d.key}`}
              className="control"
              value={intro.diligence[d.key] ?? ""}
              onChange={(e) => {
                const res = setDiligence(intro, side, d.key, (e.target.value || null) as DiligenceAnswer | null);
                if (res.ok) {
                  replaceIntro(res.intro);
                  setBlocked(null);
                } else setBlocked(res.reason);
              }}
            >
              <option value="">Not answered</option>
              {(Object.keys(DILIGENCE_ANSWERS) as DiligenceAnswer[])
                .filter((k) => !(d.key === "risk" && k === "declined"))
                .map((k) => (
                  <option key={k} value={k}>
                    {DILIGENCE_ANSWERS[k]}
                  </option>
                ))}
            </select>
          </li>
        ))}
      </ul>
      {blocked && (
        <p role="alert" className="mt-2 text-sm text-rust-700">
          {blocked}
        </p>
      )}
    </section>
  );
}

function Terms({ intro, side, dev }: { intro: Introduction; side: Side; dev: Development }) {
  const [amount, setAmount] = useState(String(intro.terms?.amount ?? dev.minimumParticipation));
  const [months, setMonths] = useState(String(intro.terms?.months ?? dev.durationMonths));
  const [why, setWhy] = useState(intro.terms?.belowMinimum ?? "");
  const [changeWhy, setChangeWhy] = useState("");
  const pounds = Number(amount.replace(/[£,\s]/g, ""));
  const small = pounds > 0 && isBelowMinimum(intro, pounds);
  const attempt = recordTerms(intro, side, { amount: pounds, months: Number(months), security: dev.security, belowMinimum: small ? why : undefined }, today(), changeWhy);
  const done = intro.status === "terms_recorded";
  const changed = !!intro.terms && (intro.terms.amount !== pounds || intro.terms.months !== Number(months));
  return (
    <section aria-labelledby="h-terms" className="border-t border-line pt-6">
      <h3 id="h-terms" className="font-display text-xl text-ink-900">
        Terms agreed privately
      </h3>
      <p className="mt-1 max-w-[65ch] text-sm text-ink-600">
        Agree the terms between yourselves, with your own solicitors. Then each side records the amount and length here. We never set, check or show the
        interest rate, and we never hold or move money.
      </p>
      {intro.terms && (
        <p className="mt-3 text-sm text-ink-900" data-testid="terms-record">
          On record: {formatPounds(intro.terms.amount)} for {intro.terms.months} months, {securityShort(intro.terms.security)}. Confirmed by{" "}
          {intro.termsConfirmedBy.length === 2 ? "both sides" : intro.termsConfirmedBy[0] === "investor" ? "the investor only" : "the operator only"}.
          {intro.terms.belowMinimum && (
            <span className="mt-1 block text-amber-700">
              Below the listing&rsquo;s smallest loan of {formatPounds(dev.minimumParticipation)}. Reason given: {intro.terms.belowMinimum}
            </span>
          )}
        </p>
      )}
      {intro.termsHistory.length > 1 && (
        <ol className="mt-2 max-w-[65ch] space-y-1 text-sm text-ink-700" aria-label="Changes to the terms">
          {intro.termsHistory.slice(1).map((h, n) => {
            const was = intro.termsHistory[n].terms;
            return (
              <li key={h.at + n}>
                {formatDate(h.at)}: {h.by === "investor" ? "the investor" : "the operator"} changed{" "}
                {[was.amount !== h.terms.amount && `${formatPounds(was.amount)} to ${formatPounds(h.terms.amount)}`, was.months !== h.terms.months && `${was.months} months to ${h.terms.months} months`, was.belowMinimum !== h.terms.belowMinimum && "the reason for a small loan"].filter(Boolean).join(", ")}
                .{h.why && ` Reason: ${h.why.replace(/\.$/, "")}.`} Both sides had to confirm again.
              </li>
            );
          })}
        </ol>
      )}
      {done ? (
        <div className="mt-4 border-l-2 border-signal-600 pl-4">
          <p className="font-semibold text-ink-900">Both sides have recorded the same terms.</p>
          <p className="mt-1 max-w-[65ch] text-sm text-ink-700">
            It is now loan {loanRefFor(intro.id)} on {midSentence(dev.title)}, {dev.place.town}. Every step from here counts only when both sides confirm it.
          </p>
          <Link href={`/demo/loan?intro=${intro.id}`} className={cx(buttonClass("primary"), "mt-3")}>
            Open the loan record
          </Link>
        </div>
      ) : (
        <div className="mt-4 grid gap-4 sm:grid-cols-[12rem_10rem_auto] sm:items-end">
          <div>
            <label htmlFor="t-amount" className="block text-sm font-medium text-ink-900">
              Amount agreed (£)
            </label>
            <input id="t-amount" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} className="control mt-1" />
          </div>
          <div>
            <label htmlFor="t-months" className="block text-sm font-medium text-ink-900">
              Length (months)
            </label>
            <input id="t-months" inputMode="numeric" value={months} onChange={(e) => setMonths(e.target.value)} className="control mt-1" />
          </div>
          {changed && (
            <div className="sm:order-last sm:col-span-3">
              <label htmlFor="t-change" className="block text-sm font-medium text-ink-900">
                Why the terms changed
              </label>
              <input id="t-change" value={changeWhy} onChange={(e) => setChangeWhy(e.target.value)} className="control mt-1 max-w-xl" />
            </div>
          )}
          {small && (
            <div className="sm:order-last sm:col-span-3">
              <label htmlFor="t-why" className="block text-sm font-medium text-ink-900">
                Why this is below the smallest loan of {formatPounds(dev.minimumParticipation)}
              </label>
              <input id="t-why" value={why} onChange={(e) => setWhy(e.target.value)} className="control mt-1 max-w-xl" />
            </div>
          )}
          <ExplainButton missing={reason(attempt)} onClick={() => { if (attempt.ok) replaceIntro(attempt.intro); }}>
            Confirm these terms as {side === "investor" ? "the investor" : "the operator"}
          </ExplainButton>
        </div>
      )}
      {!done && intro.termsConfirmedBy.length === 1 && intro.termsConfirmedBy[0] === side && (
        <p className="mt-3 text-sm text-ink-700">Now switch side and confirm as {side === "investor" ? "the operator" : "the investor"}.</p>
      )}
    </section>
  );
}
