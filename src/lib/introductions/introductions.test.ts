import { describe, expect, it } from "vitest";
import { DEVELOPMENTS } from "@/lib/marketplace";
import {
  DILIGENCE,
  documentsFor,
  investorShownToOperator,
  openDocument,
  recordTerms,
  respond,
  scriptedReply,
  seededIntroductions,
  sendMessage,
  setDiligence,
  startIntroduction,
  withdraw,
  type Introduction,
} from ".";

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
    expect(setDiligence(accepted(), "operator", "legal", true).ok).toBe(false);
    expect(ok(setDiligence(accepted(), "investor", "legal", true)).diligence.legal).toBe(true);
  });

  it("records terms only after due diligence, and only once both sides confirm the same figures", () => {
    let i = accepted();
    const terms = { amount: 50_000, months: 12, security: dev.security };
    expect(recordTerms(i, "investor", terms).ok).toBe(false);
    for (const d of DILIGENCE) i = ok(setDiligence(i, "investor", d.key, true));
    expect(recordTerms(i, "investor", { ...terms, amount: dev.fundingRequired + 1 }).ok).toBe(false);
    i = ok(recordTerms(i, "investor", terms));
    expect(i.status).toBe("accepted");
    // The operator records a different length: the record resets and needs the investor again.
    const differs = ok(recordTerms(i, "operator", { ...terms, months: 18 }));
    expect(differs.termsConfirmedBy).toEqual(["operator"]);
    expect(differs.status).toBe("accepted");
    const both = ok(recordTerms(i, "operator", terms));
    expect(both.status).toBe("terms_recorded");
    expect(Object.keys(both.terms!)).not.toContain("rate");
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
