import { describe, expect, it } from "vitest";
import { EXAMPLE_LOANS, trackRecord } from "./demo-data";
import { DISCOVERY_OPERATORS, EXAMPLE_RAISE, operatorBySlug, repaidOnTimeLabel } from "./discovery-demo";

describe("discovery preview data", () => {
  it("is fictional: ZZ company numbers only", () => {
    for (const o of DISCOVERY_OPERATORS) expect(o.companyNumber).toMatch(/^ZZ0000\d\d$/);
  });

  it("never claims more than was recorded", () => {
    for (const o of DISCOVERY_OPERATORS) {
      expect(o.confirmedByBoth).toBeLessThanOrEqual(o.loansRecorded);
      expect(o.dueConfirmed).toBeLessThanOrEqual(o.confirmedByBoth);
      expect(o.repaidOnTimeConfirmed).toBeLessThanOrEqual(o.dueConfirmed);
    }
  });

  it("the example listing has no amount, term, rate or return and points at a real example operator", () => {
    expect(Object.keys(EXAMPLE_RAISE).join(" ")).not.toMatch(/rate|return|yield|interest|amount|pounds|term/i);
    expect(operatorBySlug(EXAMPLE_RAISE.operatorSlug)).toBeDefined();
  });

  it("matches the sample profile for the operator that has one", () => {
    const f = operatorBySlug("fernhollow")!;
    const conf = trackRecord(EXAMPLE_LOANS, ["both", "verified"]);
    expect(f.loansRecorded).toBe(EXAMPLE_LOANS.length);
    expect(f.confirmedByBoth).toBe(conf.loans);
    expect(f.repaidOnTimeConfirmed).toBe(conf.onTime);
    expect(f.dueConfirmed).toBe(conf.closed);
  });

  it("shows repayments as counts, not percentages", () => {
    expect(repaidOnTimeLabel({ repaidOnTimeConfirmed: 5, dueConfirmed: 6 })).toBe("5 of 6");
    expect(repaidOnTimeLabel({ repaidOnTimeConfirmed: 0, dueConfirmed: 0 })).toBe("None due yet");
  });
});
