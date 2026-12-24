import { describe, expect, it } from "vitest";
import { DEVELOPMENTS } from "@/lib/marketplace";
import { DILIGENCE, MAX_WAITING, REPORT_REASONS, agreeMeeting, answerAsk, answerDocQuestion, askAboutDocument, askFirst, block, close, developmentFor, docState, docSummary, docSummaryText, documentsFor, downloadDocument, investorShownToOperator, loanRefFor, openDocument, pause, recordTerms, replaceDocument, reportMessage, respond, resume, scriptedReply, seededIntroductions, sendMessage, setDiligence, setDocAccess, setReviewed, startIntroduction, statusText, stepsFor, suggestMeeting, type Introduction, unblock, waitingOn, withdraw } from ".";

const NOW = "2026-12-19";
const dev = DEVELOPMENTS.find((d) => d.slug === "sneinton-seven-bed-hmo")!;

function started(by: "investor" | "operator" = "investor"): Introduction {
  const r = startIntroduction({ id: "INT-200", dev, investorRef: "YOU", startedBy: by, note: "Hello", now: NOW, existing: [] });
  if (!r.ok) throw new Error(r.reason);
  return r.intro;
}

function ok(r: ReturnType<typeof respond>): Introduction {
  if (!r.ok) throw new Error(r.reason);
  return r.intro;
}

function accepted(): Introduction {
  return ok(respond(started(), "operator", true, NOW));
}

describe("simulated introductions", () => {
  it("starts only for developments still seeking capital, with a note, and never twice", () => {
    const done = DEVELOPMENTS.find((d) => d.status !== "Seeking capital")!;
    expect(startIntroduction({ id: "x", dev: done, investorRef: "YOU", startedBy: "investor", note: "Hi", now: NOW, existing: [] }).ok).toBe(false);
    expect(startIntroduction({ id: "x", dev, investorRef: "YOU", startedBy: "investor", note: "  ", now: NOW, existing: [] }).ok).toBe(false);
    const dup = startIntroduction({ id: "x", dev, investorRef: "YOU", startedBy: "investor", note: "Hi", now: NOW, existing: [started()] });
    expect(dup.ok).toBe(false);
    if (!dup.ok) expect(dup.reason).toContain("INT-200");
  });

  it("needs mutual acceptance: the side that asked cannot accept its own request", () => {
    const i = started("investor");
    const self = respond(i, "investor", true, NOW);
    expect(self.ok).toBe(false);
    if (!self.ok) expect(self.reason).toMatch(/operator has to accept/);
    expect(ok(respond(i, "operator", true, NOW)).status).toBe("accepted");
    expect(ok(respond(i, "operator", false, NOW)).status).toBe("declined");
    // An operator's invitation is answered by the investor.
    expect(ok(respond(started("operator"), "investor", true, NOW)).status).toBe("accepted");
  });

  it("lets only the asking side withdraw, and only while waiting", () => {
    expect(withdraw(started(), "operator", NOW).ok).toBe(false);
    expect(ok(withdraw(started(), "investor", NOW)).status).toBe("withdrawn");
    expect(withdraw(accepted(), "investor", NOW).ok).toBe(false);
  });

  it("keeps messages and documents closed until both sides accept", () => {
    const i = started();
    expect(sendMessage(i, "investor", "Hi", NOW).ok).toBe(false);
    expect(openDocument(i, "investor", documentsFor(i)[0].name, NOW).ok).toBe(false);
    const a = accepted();
    const m = ok(sendMessage(a, "investor", "Question about costs", NOW));
    expect(m.messages.at(-1)).toMatchObject({ from: "investor", text: "Question about costs" });
    const r = scriptedReply(m, "operator", NOW);
    expect(r.messages.at(-1)).toMatchObject({ from: "operator", scripted: true });
  });

  it("logs what the investor opened, not the operator's own views, and only documents in the room", () => {
    const a = accepted();
    const doc = documentsFor(a)[0].name;
    expect(ok(openDocument(a, "investor", doc, NOW)).docViews).toEqual([{ doc, at: NOW }]);
    expect(ok(openDocument(a, "operator", doc, NOW)).docViews).toEqual([]);
    expect(openDocument(a, "investor", "Someone else's bank statement", NOW).ok).toBe(false);
  });

  it("lets only the investor tick their own due diligence", () => {
    expect(setDiligence(accepted(), "operator", "legal", "done").ok).toBe(false);
    expect(ok(setDiligence(accepted(), "investor", "legal", "done")).diligence.legal).toBe("done");
  });

  it("records terms only after due diligence, and only once both sides confirm the same figures", () => {
    let i = accepted();
    const terms = { amount: 50_000, months: 12, security: dev.security };
    expect(recordTerms(i, "investor", terms, NOW).ok).toBe(false);
    for (const d of DILIGENCE) i = ok(setDiligence(i, "investor", d.key, "done"));
    expect(recordTerms(i, "investor", { ...terms, amount: dev.fundingRequired + 1 }, NOW).ok).toBe(false);
    i = ok(recordTerms(i, "investor", terms, NOW));
    expect(i.status).toBe("accepted");
    // The operator records a different length: the record resets and needs the investor again.
    const differs = ok(recordTerms(i, "operator", { ...terms, months: 18 }, NOW, "The works will take longer."));
    expect(differs.termsConfirmedBy).toEqual(["operator"]);
    expect(differs.status).toBe("accepted");
    const both = ok(recordTerms(i, "operator", terms, NOW));
    expect(both.status).toBe("terms_recorded");
    expect(Object.keys(both.terms!)).not.toContain("rate");
  });

  it("opening one valuation does not mean the documents were reviewed", () => {
    const a = accepted();
    const [first, second] = documentsFor(a).map((d) => d.name);
    let i = ok(openDocument(a, "investor", first, NOW));
    i = ok(openDocument(i, "investor", first, NOW));
    expect(docSummary(i)).toEqual({ total: 6, opened: 1, reviewed: 0, questions: 0 });
    expect(stepsFor(i)[2]).toEqual({ label: "Documents reviewed: 0 of 6", done: false });
    // Reviewing is the investor's own act, on a document they opened.
    expect(setReviewed(i, "investor", second, true).ok).toBe(false);
    expect(setReviewed(i, "operator", first, true).ok).toBe(false);
    i = ok(setReviewed(i, "investor", first, true));
    i = ok(askAboutDocument(i, "investor", first, "Who instructed the valuer?", NOW));
    i = ok(askAboutDocument(i, "investor", second, "Is there a restriction on the title?", NOW));
    expect(docSummaryText(docSummary(i))).toBe("1 of 6 documents opened. 1 of 6 marked as reviewed. 2 outstanding questions.");
    i = ok(answerDocQuestion(i, "operator", i.docQuestions[0].id, "The lender on our last project did.", NOW));
    expect(docSummary(i).questions).toBe(1);
    expect(docSummary(ok(setReviewed(i, "investor", first, false))).reviewed).toBe(0);
  });

  it("needs an answer to every item, and 'need more evidence' is not finished", () => {
    let i = accepted();
    for (const d of DILIGENCE) i = ok(setDiligence(i, "investor", d.key, d.key === "risk" ? "done" : "declined"));
    expect(recordTerms(i, "investor", { amount: 50_000, months: 12, security: dev.security }, NOW).ok).toBe(true);
    i = ok(setDiligence(i, "investor", "legal", "more"));
    expect(recordTerms(i, "investor", { amount: 50_000, months: 12, security: dev.security }, NOW).ok).toBe(false);
    expect(setDiligence(i, "investor", "risk", "declined").ok).toBe(false);
  });

  it("asks why a loan is below the advertised minimum, and keeps the answer for both sides", () => {
    let i = accepted();
    for (const d of DILIGENCE) i = ok(setDiligence(i, "investor", d.key, "done"));
    const small = { amount: 5_000, months: 12, security: dev.security };
    const refused = recordTerms(i, "investor", small, NOW);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.reason).toContain("£10,000");
    i = ok(recordTerms(i, "investor", { ...small, belowMinimum: "Trial loan before a larger one." }, NOW));
    i = ok(recordTerms(i, "operator", small, NOW));
    expect(i.status).toBe("terms_recorded");
    expect(i.terms?.belowMinimum).toBe("Trial loan before a larger one.");
  });

  it("caps a new loan at what is still sought, not the whole requirement", () => {
    let i = accepted();
    for (const d of DILIGENCE) i = ok(setDiligence(i, "investor", d.key, "done"));
    const r = recordTerms(i, "investor", { amount: 170_001, months: 12, security: dev.security }, NOW);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain("£170,000");
  });

  it("keeps every version of the terms and turns into a loan on the same development", () => {
    let i = accepted();
    for (const d of DILIGENCE) i = ok(setDiligence(i, "investor", d.key, "done"));
    const terms = { amount: 50_000, months: 12, security: dev.security };
    i = ok(recordTerms(i, "investor", terms, NOW));
    i = ok(recordTerms(i, "operator", { ...terms, months: 18 }, "2026-12-20", "The works will take longer."));
    i = ok(recordTerms(i, "investor", { ...terms, months: 18 }, "2026-12-21"));
    expect(i.termsHistory.map((h) => [h.by, h.at, h.terms.months])).toEqual([["investor", NOW, 12], ["operator", "2026-12-20", 18]]);
    expect(i.developmentSlug).toBe(dev.slug);
    expect(i.loanEvents.map((e) => [e.milestone, e.party, e.kind])).toEqual([[0, "operator", "confirm"], [0, "investor", "confirm"]]);
    expect(loanRefFor("INT-102")).toBe("L-1102");
  });

  it("shows operators only a reference and which checks passed", () => {
    const seen = investorShownToOperator("INV-3K7");
    expect(Object.keys(seen).sort()).toEqual(["checks", "ref"]);
    expect(JSON.stringify(seen)).not.toMatch(/£|balance|statement/i);
  });

  it("seeds one fictional request for the demonstration operator to answer", () => {
    const [s] = seededIntroductions(NOW);
    expect(s).toMatchObject({ operatorSlug: "fernhollow", startedBy: "investor", status: "requested", fictional: true });
  });
});

describe("the rest of the introduction journey", () => {
  it("lets the side that was asked put one question before deciding", () => {
    const i = started();
    expect(askFirst(i, "investor", "Is this your first project?", NOW).ok).toBe(false);
    const asked = ok(askFirst(i, "operator", "Have you lent privately before?", NOW));
    expect(statusText(asked)).toBe("More information requested");
    expect(waitingOn(asked)).toBe("investor");
    expect(askFirst(asked, "operator", "And one more question?", NOW).ok).toBe(false);
    expect(answerAsk(asked, "operator", "I am answering myself.", NOW).ok).toBe(false);
    const answered = ok(answerAsk(asked, "investor", "Yes, twice, both repaid.", NOW));
    expect(statusText(answered)).toBe("Waiting for an answer");
    expect(waitingOn(answered)).toBe("operator");
    expect(respond(answered, "operator", true, NOW).ok).toBe(true);
  });

  it("keeps contact details out until both sides accept, and leaves ordinary figures alone", () => {
    const start = (note: string) => startIntroduction({ id: "INT-201", dev, investorRef: "YOU", startedBy: "investor", note, now: NOW, existing: [] }).ok;
    for (const bad of ["Email me at sam@example.com", "Ring 07700 900123 please", "Call +44 7700 900123", "See https://example.com"]) expect(start(bad), bad).toBe(false);
    for (const fine of ["I could lend £25,000 for 12 months from 31/03/2027", "Is the GDV of £520,000 based on 7 rooms?"]) expect(start(fine), fine).toBe(true);
    expect(sendMessage(accepted(), "investor", "Email me at sam@example.com", NOW).ok).toBe(true);
  });

  it("limits how many requests one side can have waiting", () => {
    const waiting = DEVELOPMENTS.filter((d) => d.slug !== dev.slug).slice(0, MAX_WAITING).map((d) => ({ ...started(), developmentSlug: d.slug }));
    const again = (existing: Introduction[]) => startIntroduction({ id: "INT-202", dev, investorRef: "YOU", startedBy: "investor", note: "Hello", now: NOW, existing });
    expect(again(waiting).ok).toBe(false);
    expect(again(waiting.slice(1)).ok).toBe(true);
  });

  it("pauses, resumes and closes, keeping the whole history", () => {
    let i = ok(pause(accepted(), "investor", NOW));
    expect(sendMessage(i, "operator", "Hello?", NOW).ok).toBe(false);
    expect(stepsFor(i)[1].done).toBe(true);
    i = ok(resume(i, "operator", NOW));
    expect(sendMessage(i, "operator", "Hello?", NOW).ok).toBe(true);
    expect(close(i, "investor", "", NOW).ok).toBe(false);
    i = ok(close(i, "investor", "I would rather not say", NOW));
    expect(i.events.map((e) => e.text)).toEqual(["paused the introduction", "started it again", "closed the introduction. Reason: I would rather not say"]);
    expect(resume(i, "investor", NOW).ok).toBe(false);
    // Closing does not stop a new request about the same project.
    expect(startIntroduction({ id: "INT-203", dev, investorRef: "YOU", startedBy: "investor", note: "Hello again", now: NOW, existing: [i] }).ok).toBe(true);
  });

  it("agrees a visit only when the other side says yes", () => {
    const i = accepted();
    expect(suggestMeeting(i, "investor", "Site visit", "2026-12-18", NOW).ok).toBe(false);
    const s = ok(suggestMeeting(i, "investor", "Site visit", "2027-01-08", NOW));
    expect(agreeMeeting(s, "investor", NOW).ok).toBe(false);
    expect(ok(agreeMeeting(s, "operator", NOW)).meeting?.agreed).toBe(true);
  });

  it("asks why when terms already on record change", () => {
    let i = accepted();
    for (const d of DILIGENCE) i = ok(setDiligence(i, "investor", d.key, "done"));
    const terms = { amount: 50_000, months: 12, security: dev.security };
    i = ok(recordTerms(i, "investor", terms, NOW));
    const r = recordTerms(i, "operator", { ...terms, months: 15 }, NOW);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain("Say why they changed");
    expect(ok(recordTerms(i, "operator", { ...terms, months: 15 }, NOW, "Planning took longer.")).termsHistory[1].why).toBe("Planning took longer.");
  });

  it("makes the investor read a new version again, and keeps a log of both", () => {
    const a = accepted();
    const doc = documentsFor(a)[0].name;
    let x = ok(setReviewed(ok(openDocument(a, "investor", doc, NOW)), "investor", doc, true));
    expect(docSummary(x)).toMatchObject({ opened: 1, reviewed: 1 });
    expect(replaceDocument(x, "investor", doc, "A newer valuation", NOW).ok).toBe(false);
    expect(replaceDocument(x, "operator", doc, "new", NOW).ok).toBe(false);
    x = ok(replaceDocument(x, "operator", doc, "Valuer corrected the floor area.", NOW));
    expect(docSummary(x)).toMatchObject({ opened: 0, reviewed: 0 });
    expect(setReviewed(x, "investor", doc, true).ok).toBe(false);
    x = ok(openDocument(x, "investor", doc, NOW));
    expect(docState(x, doc, NOW)).toMatchObject({ version: 2, opened: NOW });
    expect(x.docLog.map((l) => l.text)).toEqual(["opened version 1", "added version 2: Valuer corrected the floor area.", "opened version 2"]);
  });

  it("ends access after the last day, stops it at once, and allows a copy only when the operator says so", () => {
    const a = accepted();
    const doc = documentsFor(a)[0].name;
    expect(downloadDocument(a, "investor", doc, NOW).ok).toBe(false);
    expect(setDocAccess(a, "investor", doc, { download: true }, NOW).ok).toBe(false);
    expect(setDocAccess(a, "operator", doc, { until: "2020-01-01" }, NOW).ok).toBe(false);
    const dated = ok(setDocAccess(a, "operator", doc, { until: NOW, download: true }, NOW));
    expect(openDocument(dated, "investor", doc, NOW).ok).toBe(true);
    expect(downloadDocument(dated, "investor", doc, NOW).ok).toBe(true);
    expect(openDocument(dated, "investor", doc, "2099-01-01").ok).toBe(false);
    const stopped = ok(setDocAccess(a, "operator", doc, { stopped: true }, NOW));
    expect(openDocument(stopped, "investor", doc, NOW).ok).toBe(false);
    expect(openDocument(stopped, "operator", doc, NOW).ok).toBe(true);
  });

  it("lets the receiving side report a message once, and keeps the message", () => {
    const a = ok(sendMessage(accepted(), "operator", "You must decide today or lose the place.", NOW, documentsFor(accepted())[0].name));
    const id = a.messages.at(-1)!.id;
    expect(reportMessage(a, "operator", id, REPORT_REASONS[0], NOW).ok).toBe(false);
    expect(reportMessage(a, "investor", id, "whatever", NOW).ok).toBe(false);
    const r = ok(reportMessage(a, "investor", id, REPORT_REASONS[0], NOW));
    expect(r.messages.at(-1)).toMatchObject({ text: "You must decide today or lose the place.", report: { by: "investor" } });
    expect(reportMessage(r, "investor", id, REPORT_REASONS[1], NOW).ok).toBe(false);
  });

  it("blocks messages, documents and new requests both ways until the same side undoes it", () => {
    const a = accepted();
    const b = ok(block(a, "investor", NOW));
    expect(statusText(b)).toBe("Blocked");
    expect(sendMessage(b, "operator", "Hello again", NOW).ok).toBe(false);
    expect(openDocument(b, "investor", documentsFor(b)[0].name, NOW).ok).toBe(false);
    const dev = developmentFor(b)!;
    expect(startIntroduction({ id: "INT-900", dev, investorRef: b.investorRef, startedBy: "operator", note: "Hello, may we talk?", now: NOW, existing: [b] }).ok).toBe(false);
    expect(unblock(b, "operator", NOW).ok).toBe(false);
    expect(sendMessage(ok(unblock(b, "investor", NOW)), "operator", "Hello again", NOW).ok).toBe(true);
  });
});
