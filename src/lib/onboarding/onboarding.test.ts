import { describe, expect, it } from "vitest";
import {
  EMPTY_INVESTOR,
  EMPTY_OPERATOR,
  RISK_QUESTIONS,
  allPassed,
  investorAsSeenByOperator,
  investorChecks,
  lookupFixtureCompany,
  operatorChecks,
  proofOfFundsPasses,
  riskMistakes,
  simulateIdentity,
  type InvestorState,
  type OperatorState,
} from "./index";

const today = "2026-12-18";
const allRight = Object.fromEntries(RISK_QUESTIONS.map((q) => [q.key, q.answer]));

const investor: InvestorState = {
  ...EMPTY_INVESTOR,
  name: "Sam Ellery",
  experience: "some",
  category: "hnw",
  strategies: ["HMO"],
  regions: ["East Midlands"],
  declaredBand: "100-250",
  risk: allRight,
  identity: simulateIdentity("pass", today),
  proofOfFunds: { evidenced: "100-250", checkedOn: today },
  discoverable: true,
};

describe("investor sign-up checks", () => {
  it("passes when every step is complete", () => {
    expect(allPassed(investorChecks(investor))).toBe(true);
  });

  it("needs every risk question right, and says which were wrong", () => {
    expect(riskMistakes(allRight)).toEqual([]);
    expect(riskMistakes({ ...allRight, fscs: 0 })).toEqual(["fscs"]);
    const c = investorChecks({ ...investor, risk: { ...allRight, capital: 1 } }).find((x) => x.key === "risk")!;
    expect(c.state).toBe("attention");
  });

  it("proof of funds must reach the bottom of the declared range", () => {
    expect(proofOfFundsPasses("100-250", "250+")).toBe(true);
    expect(proofOfFundsPasses("100-250", "50-100")).toBe(false);
    const c = investorChecks({ ...investor, proofOfFunds: { evidenced: "10-50", checkedOn: today } }).find((x) => x.key === "proof-of-funds")!;
    expect(c.state).toBe("attention");
  });

  it("an unclear identity match goes to staff, it is never a silent fail", () => {
    const c = investorChecks({ ...investor, identity: simulateIdentity("attention", today) }).find((x) => x.key === "identity")!;
    expect(c.state).toBe("attention");
    expect(c.detail).toContain("Staff will review");
  });

  it("labels the investor category as self-declared and never decides eligibility", () => {
    const c = investorChecks(investor).find((x) => x.key === "category")!;
    expect(c.detail).toContain("self-declared");
    expect(c.limit).toContain("not assessed by us");
  });

  it("every check states its source and its limits", () => {
    for (const c of [...investorChecks(investor), ...operatorChecks(EMPTY_OPERATOR)]) {
      expect(c.source.length, c.key).toBeGreaterThan(2);
      expect(c.limit.length, c.key).toBeGreaterThan(10);
      // Only ever as a denial: "It is not a credit check."
      expect(`${c.detail} ${c.limit}`.toLowerCase()).not.toMatch(/(?<!not a )credit check|(?<!not a )guarantee|audited by us/);
    }
  });

  it("operators see only passed checks and preferences: no name, band, documents or amounts", () => {
    const seen = investorAsSeenByOperator(investor)!;
    expect(seen.checksPassed).toEqual(["Identity", "Proof of funds"]);
    const text = JSON.stringify(seen);
    expect(text).not.toContain("Sam");
    expect(text).not.toContain("100-250");
    expect(text).not.toMatch(/£|\d{4,}/);
  });

  it("an investor who has not opted in has no profile operators can see", () => {
    expect(investorAsSeenByOperator({ ...investor, discoverable: false })).toBeNull();
  });

  it("the investor's own answers are never shown as green (passed)", () => {
    const own = investorChecks(investor).filter((c) => ["preferences", "risk", "category"].includes(c.key));
    expect(own.map((c) => c.state)).toEqual(["declared", "declared", "declared"]);
  });
});

describe("operator sign-up checks", () => {
  const good: OperatorState = {
    ...EMPTY_OPERATOR,
    name: "Alex Tester",
    companyNumber: "ZZ000001",
    company: { number: "ZZ000001", checkedOn: today },
    yearsExperience: 8,
    strategies: ["HMO"],
    projects: [{ project: "Four-bed HMO", year: 2024, amountPounds: 90_000, outcome: "repaid_on_time" }],
    completeDeclaration: true,
    identity: simulateIdentity("pass", today),
    references: [
      { role: "Solicitor", name: "A Fictional Solicitor", contacted: today, replied: today },
      { role: "Accountant", name: "A Fictional Accountant", contacted: today, replied: today },
    ],
    directorConfirmed: today,
  };

  it("passes for an active company whose director matches", () => {
    expect(allPassed(operatorChecks(good))).toBe(true);
  });

  it("refuses real-looking company numbers in the demonstration", () => {
    expect(lookupFixtureCompany("12345678")).toBe("not_fictional");
    expect(lookupFixtureCompany("SC123456")).toBe("not_fictional");
    expect(lookupFixtureCompany("zz000001")).not.toBeNull();
    expect(lookupFixtureCompany("ZZ999999")).toBeNull();
  });

  it("flags overdue accounts, liquidation and insolvency history for staff", () => {
    const at = (n: string) => operatorChecks({ ...good, companyNumber: n, company: { number: n, checkedOn: today } });
    expect(at("ZZ000002").find((c) => c.key === "companies-house")!.state).toBe("attention");
    const liq = at("ZZ000003");
    expect(liq.find((c) => c.key === "companies-house")!.detail).toContain("liquidation");
    expect(liq.find((c) => c.key === "insolvency")!.state).toBe("attention");
  });

  it("a resigned director does not count as a match", () => {
    // Alex Tester resigned from ZZ000003 in 2018.
    const c = operatorChecks({ ...good, company: { number: "ZZ000003", checkedOn: today } }).find((x) => x.key === "directors")!;
    expect(c.state).toBe("attention");
  });

  it("a director name match stays amber until staff confirm it", () => {
    const c = operatorChecks({ ...good, directorConfirmed: undefined }).find((x) => x.key === "directors")!;
    expect(c.state).toBe("attention");
    expect(c.detail).toContain("Possible match");
    expect(operatorChecks(good).find((x) => x.key === "directors")!.state).toBe("passed");
  });

  it("references stay in progress until staff hear back, and track record is self-reported, not green", () => {
    const contacted = good.references.map((x) => ({ ...x, replied: undefined }));
    expect(operatorChecks({ ...good, references: contacted }).find((x) => x.key === "references")!.state).toBe("pending");
    expect(operatorChecks(good).find((x) => x.key === "track-record")!.state).toBe("declared");
  });

  it("track record waits for the declaration that every loan, good or bad, is listed", () => {
    const c = operatorChecks({ ...good, completeDeclaration: false }).find((x) => x.key === "track-record")!;
    expect(c.state).toBe("not_started");
    expect(operatorChecks(good).find((x) => x.key === "track-record")!.detail).toContain("self-reported");
  });
});
