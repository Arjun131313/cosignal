"use client";

import { useState } from "react";
import { FileText, Lock } from "lucide-react";
import { ExplainButton } from "@/components/explain-button";
import { buttonClass, cx } from "@/components/ui";
import { formatDate } from "@/lib/format";
import {
  answerDocQuestion,
  askAboutDocument,
  docState,
  docSummary,
  docSummaryText,
  documentsFor,
  downloadDocument,
  openDocument,
  replaceDocument,
  setDocAccess,
  setReviewed,
  type DocAccess,
  type DocQuestion,
  type DocState,
  type Introduction,
  type Result,
  type Side,
} from "@/lib/introductions";
import type { DevDocument, Evidence } from "@/lib/marketplace";
import { replaceIntro, today } from "./store";

/** Who supplied each document. We never say the contents are right. */
const DOC_SOURCE: Record<Evidence, string> = {
  verified: "Staff matched it to its source (simulated); contents not checked by us.",
  both: "Supplied by the operator and acknowledged by investors on earlier loans.",
  self: "Supplied by the operator.",
};

const reason = (r: Result) => (r.ok ? null : r.reason);
const keep = (r: Result) => { if (r.ok) replaceIntro(r.intro); };
const idFor = (prefix: string, doc: string) => `${prefix}-${doc.replace(/\W+/g, "-")}`;

export function DocumentRoom({ intro, side }: { intro: Introduction; side: Side }) {
  const docs = documentsFor(intro);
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
        {docs.map((d) => (
          <DocRow key={d.name} intro={intro} side={side} d={d} />
        ))}
      </ul>
      {intro.docLog.length > 0 && (
        <details className="fold mt-3 text-sm" data-testid="doc-log">
          <summary>Who opened or changed what ({intro.docLog.length})</summary>
          <ol className="mt-2 space-y-1 text-ink-700">
            {intro.docLog.toReversed().map((l, n) => (
              <li key={n}>
                {formatDate(l.at)}: {l.by === "investor" ? "the investor" : "the operator"} {l.text.replace(/\.$/, "")}. {l.doc}.
              </li>
            ))}
          </ol>
          <p className="mt-2 text-xs text-ink-600">Both sides see this list, and neither can change it.</p>
        </details>
      )}
    </section>
  );
}

function DocRow({ intro, side, d }: { intro: Introduction; side: Side; d: DevDocument }) {
  const [shown, setShown] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const s = docState(intro, d.name, today());
  const byInvestor = side === "operator" ? " by the investor" : "";
  const visible = shown && (side === "operator" || !s.closed);

  function download() {
    const r = downloadDocument(intro, side, d.name, today());
    if (!r.ok) return;
    replaceIntro(r.intro);
    const text = `${d.name}, version ${s.version}\nCopy for ${side === "investor" ? "the investor" : "the operator"} in ${intro.id}, ${formatDate(today())}\n\nThis is a fictional document from the Gablevest demonstration. It has no real contents.\n`;
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${intro.id}-${d.name.replace(/\W+/g, "-").replace(/-$/, "").toLowerCase()}-v${s.version}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <li className="border-t border-line py-3" data-testid={idFor("doc", d.name)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex gap-2 text-sm font-medium text-ink-900">
            <FileText size={15} className="mt-0.5 shrink-0" aria-hidden="true" /> {d.name}
          </p>
          <p className="mt-0.5 text-xs text-ink-600">
            {d.kind}, {d.pages} pages. {DOC_SOURCE[d.evidence]}
          </p>
          {s.version > 1 && (
            <p className="mt-0.5 text-xs text-ink-800">
              Version {s.version}, added {formatDate(s.versions.at(-1)!.at)}: {s.versions.at(-1)!.why.replace(/\.$/, "")}.
            </p>
          )}
          <p className="mt-0.5 text-xs text-ink-800">
            {s.reviewed
              ? `Marked as reviewed${byInvestor}`
              : s.opened
                ? `Opened${byInvestor} ${formatDate(s.opened)}, not marked as reviewed`
                : `${s.version > 1 ? "This version not opened" : "Not opened"}${byInvestor} yet`}
          </p>
          {s.closed ? (
            <p className="mt-0.5 text-xs text-amber-700">{side === "operator" ? (s.stopped ? "You have stopped access." : s.closed.split(". ")[0] + ".") : s.closed}</p>
          ) : (
            s.until && <p className="mt-0.5 text-xs text-ink-800">Can be opened until {formatDate(s.until)}</p>
          )}
        </div>
        <button
          type="button"
          className={cx(buttonClass("secondary", "sm"), "shrink-0")}
          aria-expanded={visible}
          onClick={() => {
            if (visible) return setShown(false);
            const res = openDocument(intro, side, d.name, today());
            setProblem(reason(res));
            keep(res);
            setShown(res.ok);
          }}
        >
          {visible ? "Close" : "Open"}
          <span className="sr-only"> {d.name}</span>
        </button>
      </div>
      {problem && s.closed && side === "investor" && (
        <p role="alert" className="mt-2 text-sm text-amber-700">
          {problem}
        </p>
      )}
      {visible && (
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
                <input type="checkbox" className="h-4 w-4" checked={s.reviewed} onChange={(e) => keep(setReviewed(intro, side, d.name, e.target.checked, today()))} />
                I have reviewed this document
              </label>
              <div className="mt-3">
                <ExplainButton variant="secondary" missing={reason(downloadDocument(intro, side, d.name, today()))} onClick={download}>
                  Download a copy
                </ExplainButton>
              </div>
              <AskAboutDoc intro={intro} doc={d.name} />
            </>
          )}
        </figure>
      )}
      {side === "operator" && <DocControls intro={intro} doc={d.name} s={s} />}
      {intro.docQuestions
        .filter((q) => q.doc === d.name)
        .map((q) => (
          <DocQuestionRow key={q.id} intro={intro} side={side} q={q} />
        ))}
    </li>
  );
}

/** The operator decides who can read each document and for how long. Every change is logged. */
function DocControls({ intro, doc, s }: { intro: Introduction; doc: string; s: DocState }) {
  const [why, setWhy] = useState("");
  const [until, setUntil] = useState("");
  const now = today();
  const change = (c: DocAccess) => keep(setDocAccess(intro, "operator", doc, c, now));
  const dated = setDocAccess(intro, "operator", doc, { until }, now);
  const newer = replaceDocument(intro, "operator", doc, why, now);
  return (
    <details className="fold mt-2 text-sm">
      <summary>
        Change access or version<span className="sr-only"> of {doc}</span>
      </summary>
      <div className="mt-2 grid max-w-md gap-4 pb-2">
        <div className="flex flex-wrap gap-2">
          <button type="button" className={buttonClass("secondary", "sm")} onClick={() => change({ stopped: !s.stopped })}>
            {s.stopped ? "Give access again" : "Stop access now"}
          </button>
          <button type="button" className={buttonClass("secondary", "sm")} onClick={() => change({ download: !s.download })}>
            {s.download ? "Stop copies" : "Allow copies"}
          </button>
        </div>
        <p className="text-xs text-ink-600">
          {s.download ? "The investor can download a copy. A copy already taken cannot be called back." : "The investor can read it here but not download it. That cannot stop a photo or a screenshot."}
        </p>
        <div>
          <label htmlFor={idFor("until", doc)} className="block font-medium text-ink-900">
            Last day it can be opened
          </label>
          <input id={idFor("until", doc)} type="date" className="control mb-2 mt-1" value={until} onChange={(e) => setUntil(e.target.value)} />
          <div className="flex flex-wrap items-start gap-2">
            <ExplainButton variant="secondary" missing={until ? reason(dated) : "Choose a date."} onClick={() => { keep(dated); setUntil(""); }}>
              Set the date
            </ExplainButton>
            {s.until && (
              <button type="button" className={buttonClass("ghost")} onClick={() => change({ until: null })}>
                Remove the end date
              </button>
            )}
          </div>
        </div>
        <div>
          <label htmlFor={idFor("newer", doc)} className="block font-medium text-ink-900">
            What changed in the new version
          </label>
          <input id={idFor("newer", doc)} className="control mb-2 mt-1" value={why} onChange={(e) => setWhy(e.target.value)} />
          <ExplainButton variant="secondary" missing={reason(newer)} onClick={() => { keep(newer); setWhy(""); }}>
            Add version {s.version + 1} (simulated)
          </ExplainButton>
          <p className="mt-1 text-xs text-ink-600">The investor will have to open and review it again.</p>
        </div>
      </div>
    </details>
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
