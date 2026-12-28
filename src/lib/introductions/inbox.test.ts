import { describe, expect, it } from "vitest";
import { respond, seededIntroductions, withdraw, startIntroduction } from "./index";
import { PROMPTS, inbox, inboxCount, lastWord, otherParty, withPrompt } from "./inbox";
import { developmentBySlug } from "@/lib/marketplace";

const seeded = seededIntroductions("2026-12-01")[0];
const dev = developmentBySlug("sneinton-seven-bed-hmo")!;
const start = startIntroduction({ id: "INT-200", dev, investorRef: "YOU", startedBy: "investor", note: "Hello, I would like to know more.", now: "2026-12-02", existing: [] });
if (!start.ok) throw new Error(start.reason);
const mine = start.intro;

describe("the introductions inbox", () => {
  it("shows an operator a reference and never a name", () => {
    expect(otherParty(seeded, "operator")).toBe(`Investor ${seeded.investorRef}`);
    expect(otherParty(mine, "investor")).toBe("Fernhollow Homes Ltd");
  });
  it("counts what is waiting for this side only", () => {
    expect(inboxCount([seeded, mine], "operator", "turn")).toBe(2);
    expect(inboxCount([mine], "investor", "turn")).toBe(0);
    const no = respond(mine, "operator", false, "2026-12-03");
    const back = withdraw(mine, "investor", "2026-12-03");
    if (!no.ok || !back.ok) throw new Error("both are allowed");
    expect(inboxCount([no.intro, back.intro, mine], "investor", "ended")).toBe(2);
  });
  it("finds an introduction by project, place, company or something said in it", () => {
    for (const q of ["sneinton", "fernhollow hmo", "INT-200", "know more"]) expect(inbox([mine], "investor", "all", q)).toHaveLength(1);
    expect(inbox([mine], "investor", "all", "cardiff")).toHaveLength(0);
  });
  it("marks your own last words and dates the latest thing", () => {
    expect(lastWord(mine, "investor")).toEqual({ text: "You: Hello, I would like to know more.", at: "2026-12-02" });
    expect(lastWord(mine, "operator").text).toBe("Hello, I would like to know more.");
  });
  it("adds a prompt once, and never one that breaks the rules on contact details", () => {
    const p = PROMPTS.investor[0];
    expect(withPrompt("Hello.", p)).toBe(`Hello. ${p}`);
    expect(withPrompt(`Hello. ${p}`, p)).toBe(`Hello. ${p}`);
    const all = PROMPTS.investor.reduce(withPrompt, mine.messages[0].text);
    expect(startIntroduction({ id: "INT-201", dev, investorRef: "YOU", startedBy: "investor", note: all, now: "2026-12-02", existing: [] }).ok).toBe(true);
  });
});
