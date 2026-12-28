"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, Plus, Search, UserRound } from "lucide-react";
import { ExplainButton } from "@/components/explain-button";
import { buttonClass, cx } from "@/components/ui";
import { formatDate, formatPounds } from "@/lib/format";
import {
  isBelowMinimum,
  loanRefFor,
  midSentence,
  DILIGENCE,
  DILIGENCE_ANSWERS,
  CLOSE_REASONS,
  MEETING_KINDS,
  REPORT_REASONS,
  agreeMeeting,
  block,
  unblock,
  reportMessage,
  answerAsk,
  askFirst,
  close,
  pause,
  resume,
  statusText,
  suggestMeeting,
  waitingOn,
  developmentFor,
  docSummary,
  documentsFor,
  investorShownToOperator,
  isOpen,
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
  type MeetingKind,
  type Introduction,
  type Result,
  type Side,
} from "@/lib/introductions";
import { DEVELOPMENTS, compactPounds, fundingLedger, operatorBySlug, placeLabel, securityShort, type Development } from "@/lib/marketplace";
import { INVESTOR_PROFILES } from "@/lib/marketplace/investors";
import { INBOX_VIEWS, PROMPTS, inbox, inboxCount, lastWord, otherParty, withPrompt, type InboxView } from "@/lib/introductions/inbox";
import { CompanyMark, Photo } from "@/components/market/primitives";
import { Parts } from "@/components/tabs";
import { DocumentRoom } from "./document-room";
import { replaceIntro, resetIntros, setIntros, today, useIntros } from "./store";

/** The demonstration operator the visitor plays on the operator side. */
const DEMO_OPERATOR = "fernhollow";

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

  const writing = !current && (start ? "start" : invite ? "invite" : null);
  const busy = !!current || !!writing;

  return (
    <div className="grid gap-5">
      <SideSwitch side={side} />
      <div className="grid rounded-2xl border border-line bg-white shadow-[var(--shadow-card)] lg:min-h-[40rem] lg:grid-cols-[20rem_minmax(0,1fr)]">
        {/* A phone shows the list or one introduction, never both. */}
        <nav aria-label="Introductions" className={cx("min-w-0 border-line lg:border-r", busy && "max-lg:hidden")}>
          <InboxList list={visible} side={side} current={current?.id ?? null} />
          <button type="button" onClick={() => { resetIntros(); go(null); }} className="mx-4 my-4 text-sm text-ink-600 underline underline-offset-2 hover:text-ink-900">
            Reset the simulation
          </button>
        </nav>

        <div className={cx("min-w-0 p-5 sm:p-7", !busy && "max-lg:border-t max-lg:border-line")}>
          {busy && (
            <Link href="/demo/introductions" scroll={false} className="-ml-1 mb-4 inline-flex min-h-9 items-center gap-1 font-medium text-ink-700 hover:text-ink-900 lg:hidden">
              <ChevronLeft size={18} aria-hidden="true" /> All introductions
            </Link>
          )}
          {current ? (
            <Room key={current.id} intro={current} side={side} />
          ) : writing === "start" ? (
            <StartAsInvestor key={start} slug={start!} onDone={go} />
          ) : writing === "invite" ? (
            <StartAsOperator key={invite} investorRef={invite!} onDone={go} />
          ) : (
            <div className="max-w-[58ch] text-ink-700 lg:py-16 lg:pl-8">
              <h2 className="font-display text-xl text-ink-900">Choose an introduction, or start one</h2>
              <p className="mt-2">
                As an investor, open any development seeking capital and press Express interest. As an operator, browse the{" "}
                <Link href="/marketplace/investors" className="font-semibold text-ink-900 underline underline-offset-2">
                  investor profiles
                </Link>{" "}
                and invite one. A fictional investor has already asked about one of your listings: switch to the operator side to answer.
              </p>
              {side === "investor" && (
                <Link href="/marketplace?tab=developments&open=1" className={cx(buttonClass("primary"), "mt-5")}>
                  Find a development
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** Every introduction on this side, with what was last said and whose turn it is. */
function InboxList({ list, side, current }: { list: Introduction[]; side: Side; current: string | null }) {
  const [view, setView] = useState<InboxView>("all");
  const [q, setQ] = useState("");
  const shown = inbox(list, side, view, q);
  return (
    <>
      <div className="border-b border-line p-4">
        <h2 className="font-display text-lg text-ink-900">{side === "investor" ? "Your introductions" : "Introductions for your listings"}</h2>
        {list.length > 0 && (
          <>
            <div className="relative mt-3">
              <Search size={17} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" />
              <input type="search" aria-label="Search your introductions" placeholder="Project, company or message" value={q} onChange={(e) => setQ(e.target.value)} className="control !pl-9" />
            </div>
            <div role="group" aria-label="Which introductions" className="mt-3 flex gap-1.5">
              {(Object.keys(INBOX_VIEWS) as InboxView[]).map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={view === v}
                  onClick={() => setView(v)}
                  className={cx("h-9 rounded-lg px-2.5 text-sm font-medium transition-colors", view === v ? "bg-ink-900 text-white" : "text-ink-700 hover:bg-ink-100")}
                >
                  {INBOX_VIEWS[v]} <span className="num font-normal">{inboxCount(list, side, v)}</span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
      {shown.length === 0 ? (
        <p className="p-4 text-ink-600" role="status">
          {list.length === 0 ? "None yet. Anything you ask for shows up here." : q.trim() ? `Nothing here matches “${q.trim()}”.` : view === "turn" ? "Nothing is waiting for you." : "None have ended."}
        </p>
      ) : (
        <ul>
          {shown.map((i) => {
            const on = i.id === current;
            const last = lastWord(i, side);
            return (
              <li key={i.id} className="border-b border-line">
                <Link href={`/demo/introductions?id=${i.id}`} scroll={false} aria-current={on ? "page" : undefined} className={cx("flex gap-3 p-4", on ? "bg-ink-100" : "hover:bg-paper")}>
                  <Face intro={i} side={side} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-semibold text-ink-900">{otherParty(i, side)}</span>
                      <span className="shrink-0 text-sm text-ink-600">{shortDate(last.at)}</span>
                    </span>
                    <span className="block truncate text-sm text-ink-900">{developmentFor(i)?.title ?? i.developmentSlug}</span>
                    <span className="block truncate text-sm text-ink-600">{last.text}</span>
                    <span className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm">
                      {waitingOn(i) === side && <span className="rounded-md bg-amber-50 px-2 py-0.5 font-medium text-amber-700 ring-1 ring-inset ring-amber-600/30">Your turn</span>}
                      <span className="text-ink-600">
                        {i.id}, {statusText(i).toLowerCase()}
                      </span>
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

const shortDate = (d: string) => formatDate(d).replace(/^(\d+ \w{3})\w*( \d{4})$/, "$1");

/** A company's mark, or a plain figure for an investor, who is never named. */
function Face({ intro, side, size = 42 }: { intro: Introduction; side: Side; size?: number }) {
  const op = side === "investor" ? operatorBySlug(intro.operatorSlug) : undefined;
  if (op) return <CompanyMark operator={op} size={size} />;
  return (
    <span aria-hidden="true" style={{ width: size, height: size }} className="grid shrink-0 place-items-center rounded-full bg-ink-100 text-ink-700">
      <UserRound size={size * 0.5} />
    </span>
  );
}

/** Offers a question. Pressing it adds the words, which can still be changed before anything is sent. */
function Prompts({ side, text, said = "", onAdd }: { side: Side; text: string; /** Already sent, so not offered again. */ said?: string; onAdd: (text: string) => void }) {
  const left = PROMPTS[side].filter((p) => !text.includes(p) && !said.includes(p));
  if (!left.length) return null;
  return (
    <div role="group" aria-label="Questions you could add" className="mt-2.5 flex flex-wrap gap-2">
      {left.map((p) => (
        <button key={p} type="button" onClick={() => onAdd(withPrompt(text, p))} className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 py-1 text-left text-sm text-ink-800 ring-1 ring-inset ring-ink-200 hover:ring-ink-400">
          <Plus size={15} aria-hidden="true" className="shrink-0 text-ink-500" /> {p}
        </button>
      ))}
    </div>
  );
}

/** What is being talked about, beside the conversation. Everything on it is what the operator says. */
function ProjectCard({ dev }: { dev: Development }) {
  return (
    <div className="overflow-hidden rounded-xl border border-line">
      <div className="aspect-[16/10] bg-paper-2">
        <Photo stem={dev.photos[0]} alt="" />
      </div>
      <div className="p-4">
        <p className="font-semibold leading-snug text-ink-900">{dev.title}</p>
        <p className="text-sm text-ink-600">{placeLabel(dev.place)}</p>
        <dl className="mt-3 space-y-1.5 border-t border-line pt-3 text-sm">
          {(
            [
              ["Still sought", compactPounds(fundingLedger(dev).stillSought ?? dev.fundingRequired)],
              ["Smallest loan", compactPounds(dev.minimumParticipation)],
              ["Duration", `${dev.durationMonths} months`],
              ["Security offered", securityShort(dev.security)],
              ["Plans to repay by", dev.exit.route],
            ] as const
          ).map(([k, v]) => (
            <div key={k} className="flex justify-between gap-3">
              <dt className="text-ink-600">{k}</dt>
              <dd className="num text-right font-medium text-ink-900">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-sm text-ink-600">Self-reported by the operator. Capital at risk.</p>
        <Link href={`/marketplace/developments/${dev.slug}`} className="mt-2 inline-block text-sm font-medium text-ink-900 underline decoration-ink-300 underline-offset-4 hover:decoration-ink-900">
          See the project
        </Link>
      </div>
    </div>
  );
}

const BESIDE = "grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1fr)_17rem]";

function SideSwitch({ side }: { side: Side }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <p className="text-sm text-ink-700" id="side-label">
        You are acting as
      </p>
      <div role="group" aria-labelledby="side-label" className="flex rounded-xl bg-ink-100 p-1">
        {(["investor", "operator"] as Side[]).map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={side === s}
            onClick={() => setIntros((x) => ({ ...x, side: s }))}
            className={cx("min-h-9 rounded-lg px-3.5 text-sm font-semibold transition-colors", side === s ? "bg-white text-ink-900 shadow-[var(--shadow-card)]" : "text-ink-700 hover:text-ink-900")}
          >
            {s === "investor" ? "Capital investor" : "Operator of the listing"}
          </button>
        ))}
      </div>
      <p className="min-w-60 flex-1 text-sm text-ink-600">Switch to play the other side. As the operator you answer for each listing; Fernhollow Homes is your own company. Everything stays in this browser.</p>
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
    <div className={BESIDE}>
    <section aria-labelledby="h-start" className="min-w-0">
      <h2 id="h-start" className="font-display text-2xl text-ink-900">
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
      <textarea id="intro-note" value={note} onChange={(e) => setNote(e.target.value)} rows={5} className="mt-1 w-full max-w-[65ch] rounded-lg border border-ink-300 p-3 leading-relaxed" />
      <Prompts side="investor" text={note} onAdd={setNote} />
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
    <aside aria-label="The project">
      <ProjectCard dev={dev} />
    </aside>
    </div>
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
    <div className={BESIDE}>
    <section aria-labelledby="h-invite" className="min-w-0">
      <h2 id="h-invite" className="font-display text-2xl text-ink-900">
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
      <textarea id="invite-note" value={note} onChange={(e) => setNote(e.target.value)} rows={5} className="mt-1 w-full max-w-[65ch] rounded-lg border border-ink-300 p-3 leading-relaxed" />
      <Prompts side="operator" text={note} onAdd={setNote} />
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
    {dev && (
      <aside aria-label="The project">
        <ProjectCard dev={dev} />
      </aside>
    )}
    </div>
  );
}

function Room({ intro, side }: { intro: Introduction; side: Side }) {
  const dev = developmentFor(intro);
  if (!dev) return <p className="text-sm text-rust-700">This introduction refers to a listing that no longer exists. Reset the simulation to start again.</p>;
  const op = operatorBySlug(intro.operatorSlug);
  const inv = investorShownToOperator(intro.investorRef);
  const steps = stepsFor(intro);
  return (
    <article aria-labelledby="h-room" className="grid grid-cols-1 gap-7">
      <header>
        <div className="flex items-start gap-4">
          <Face intro={intro} side={side} size={52} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1.5">
              <h2 id="h-room" className="min-w-0 font-display text-2xl leading-tight text-ink-900">
                <Link href={`/marketplace/developments/${dev.slug}`} className="hover:underline">
                  {dev.title}
                </Link>
              </h2>
              <span data-testid="intro-status" className="rounded-md bg-ink-100 px-2.5 py-1 text-sm font-semibold text-ink-900">
                {statusText(intro)}
              </span>
            </div>
            <p className="mt-1 text-ink-700">
              {op?.company} and {inv.ref.replace(/^Your/, "your")}
            </p>
            <p className="mt-1 text-sm text-ink-600">
              {intro.id}. Started by {intro.startedBy === "investor" ? "the investor" : "the operator"} on {formatDate(intro.requestedOn)}. Fictional.
              {inv.checks.length > 0 && <> {inv.checks.map((c, n) => (n ? c.toLowerCase() : c)).join(" and ")} of the investor checked by a provider (simulated). Not a credit check; no amounts are shared.</>}
            </p>
          </div>
        </div>
        <ol className="mt-5 grid gap-x-2 gap-y-2 text-sm sm:grid-cols-5" aria-label="Progress">
          {steps.map((s) => (
            <li key={s.label} className={cx("border-t-[3px] pt-2 leading-snug", s.done ? "border-ink-900 text-ink-900" : "border-line text-ink-600")}>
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
      {intro.blockedBy && (
        <section aria-labelledby="h-blocked" className="rounded-xl border border-ink-300 bg-paper p-5">
          <h3 id="h-blocked" className="font-semibold text-ink-900">
            {intro.blockedBy === side ? "You have blocked the other side" : "The other side has blocked this conversation"}
          </h3>
          <p className="mt-1 max-w-[65ch] text-sm text-ink-700">
            Messages and documents are closed both ways, and neither of you can start another introduction. Everything already here is kept.
            {intro.status === "terms_recorded" && " Blocking does not change the loan. Its record stays open to both of you."}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            {intro.blockedBy === side && (
              <button type="button" className={buttonClass("primary")} onClick={() => { const r = unblock(intro, side, today()); if (r.ok) replaceIntro(r.intro); }}>
                Remove the block
              </button>
            )}
            {intro.status === "terms_recorded" && (
              <Link href={`/demo/loan?intro=${intro.id}`} className={buttonClass("secondary")}>
                Open the loan record
              </Link>
            )}
          </div>
        </section>
      )}
      {intro.status === "paused" && !intro.blockedBy && (
        <section aria-labelledby="h-paused" className="rounded-xl border border-ink-300 bg-paper p-5">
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
        <Parts
          label="Parts of this introduction"
          parts={[
            {
              id: "conversation",
              label: "Conversation",
              content: (
                <div className={BESIDE}>
                  <Messages intro={intro} side={side} />
                  <div className="space-y-6">
                    <MeetingPanel intro={intro} side={side} />
                    <ProjectCard dev={dev} />
                  </div>
                </div>
              ),
            },
            { id: "documents", label: "Documents", content: <DocumentRoom intro={intro} side={side} /> },
            { id: "diligence", label: "Due diligence", content: <Diligence key={side} intro={intro} side={side} /> },
            { id: "terms", label: "Terms", content: <Terms intro={intro} side={side} dev={dev} /> },
          ]}
        />
      )}
      {!isOpen(intro) && <MessageList intro={intro} side={side} messages={intro.messages} />}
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
      {(isOpen(intro) || intro.status === "paused") && !intro.blockedBy && <EndPanel intro={intro} side={side} />}
    </article>
  );
}

function MeetingPanel({ intro, side }: { intro: Introduction; side: Side }) {
  const [kind, setKind] = useState<MeetingKind>(MEETING_KINDS[0]);
  const [date, setDate] = useState("");
  const attempt = suggestMeeting(intro, side, kind, date, today());
  const m = intro.meeting;
  return (
    <section aria-labelledby="h-meet" data-testid="meeting">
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
        <div className="mt-3 grid gap-3">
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
      <summary>{{ paused: "Close or block this introduction", accepted: "Pause, close or block this introduction" }[intro.status as string] ?? "Block the other side"}</summary>
      <div className="mt-3 grid max-w-xl gap-5 text-sm text-ink-700">
        {intro.status === "accepted" && (
          <div>
            <p>Pausing closes messages and documents until either side starts it again.</p>
            <button type="button" className={cx(buttonClass("secondary"), "mt-2")} onClick={() => { const r = pause(intro, side, today()); if (r.ok) replaceIntro(r.intro); }}>
              Pause
            </button>
          </div>
        )}
        {intro.status !== "terms_recorded" && (<div>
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
        </div>)}
        <div>
          <p>Blocking closes messages and documents at once and stops new requests between you. Use it if someone is rude, pushy or asks you to go around the checks. You can undo it.</p>
          <button type="button" className={cx(buttonClass("secondary"), "mt-2")} onClick={() => { const r = block(intro, side, today()); if (r.ok) replaceIntro(r.intro); }}>
            Block {side === "investor" ? "the operator" : "the investor"}
          </button>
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
      <section aria-labelledby="h-answer" className="rounded-xl border border-ink-300 bg-paper p-5">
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
    <section aria-labelledby="h-wait" className="rounded-xl border border-line bg-paper p-5">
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

function MessageList({ intro, side, messages }: { intro: Introduction; side: Side; messages: Introduction["messages"] }) {
  return (
    <ul className="flex flex-col gap-4" aria-label="Messages">
      {messages.map((m) => (
        <li key={m.id} className={cx("w-fit min-w-0 max-w-[min(60ch,88%)]", m.from === side && "self-end")}>
          <p className={cx("mb-1 text-sm text-ink-600", m.from === side && "text-right")}>
            {m.from === side ? "You, as the " + m.from : m.from === "investor" ? "Investor" : "Operator"}, {formatDate(m.at)}
            {m.scripted ? ". Fictional reply" : ""}
          </p>
          <p className={cx("whitespace-pre-line rounded-2xl px-4 py-3 leading-relaxed text-ink-900 [overflow-wrap:anywhere]", m.from === side ? "rounded-tr-md bg-ink-100" : "rounded-tl-md border border-line bg-white")}>{m.text}</p>
          {m.doc && <p className="mt-1 text-sm text-ink-700">About a document in the room: {m.doc}</p>}
          {m.report?.by === side ? (
            <p className="mt-1 text-xs text-ink-700">
              You reported this on {formatDate(m.report.at)}: {m.report.why.toLowerCase()}. This is a demonstration, so nobody has been told.
            </p>
          ) : (
            m.from !== side && !m.report && <ReportMessage intro={intro} side={side} id={m.id} />
          )}
        </li>
      ))}
    </ul>
  );
}

function ReportMessage({ intro, side, id }: { intro: Introduction; side: Side; id: string }) {
  const [why, setWhy] = useState("");
  const attempt = reportMessage(intro, side, id, why, today());
  return (
    <details className="fold mt-1 text-xs">
      <summary>Report</summary>
      <div className="mt-2 max-w-sm text-sm">
        <label htmlFor={`why-${id}`} className="block font-medium text-ink-900">
          What is wrong with this message
        </label>
        <select id={`why-${id}`} className="control mb-2 mt-1" value={why} onChange={(e) => setWhy(e.target.value)}>
          <option value="">Choose a reason</option>
          {REPORT_REASONS.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
        <ExplainButton variant="secondary" missing={reason(attempt)} onClick={() => { if (attempt.ok) replaceIntro(attempt.intro); }}>
          Report this message
        </ExplainButton>
      </div>
    </details>
  );
}

function Messages({ intro, side }: { intro: Introduction; side: Side }) {
  const [text, setText] = useState("");
  const [doc, setDoc] = useState("");
  const [find, setFind] = useState("");
  const found = intro.messages.filter((m) => m.text.toLowerCase().includes(find.trim().toLowerCase()));
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (pending.current) clearTimeout(pending.current); }, []);
  const attempt = sendMessage(intro, side, text, today(), doc || undefined);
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
        <MessageList intro={intro} side={side} messages={found} />
        {found.length === 0 && <p className="text-sm text-ink-700">No message contains “{find.trim()}”.</p>}
      </div>
      <div className="mt-6 border-t border-line pt-5">
        <label htmlFor="msg" className="block font-semibold text-ink-900">
          Write to {side === "investor" ? "the operator" : "the investor"}
        </label>
        <textarea id="msg" value={text} onChange={(e) => setText(e.target.value)} rows={3} className="mt-1.5 w-full rounded-lg border border-ink-300 p-3 leading-relaxed" />
        <Prompts side={side} text={text} said={intro.messages.map((m) => m.text).join("\n")} onAdd={setText} />
      </div>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 flex-1 basis-56">
          <label htmlFor="msg-doc" className="block text-sm font-medium text-ink-900">
            Point to a document (optional)
          </label>
          <select id="msg-doc" className="control mt-1" value={doc} onChange={(e) => setDoc(e.target.value)}>
            <option value="">None</option>
            {documentsFor(intro).map((d) => (
              <option key={d.name}>{d.name}</option>
            ))}
          </select>
        </div>
        <ExplainButton
          missing={reason(attempt)}
          onClick={() => {
            if (!attempt.ok) return;
            replaceIntro(attempt.intro);
            setText("");
            setDoc("");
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

function Diligence({ intro, side }: { intro: Introduction; side: Side }) {
  const [blocked, setBlocked] = useState<string | null>(null);
  const docs = docSummary(intro);
  return (
    <section aria-labelledby="h-dd">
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
                  Only {docs.reviewed} of {docs.total} documents are marked as reviewed in Documents.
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
    <section aria-labelledby="h-terms">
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
