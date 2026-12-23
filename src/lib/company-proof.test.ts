import { describe, expect, it } from "vitest";
import { companyFact } from "./company-proof";

const f = { company_number: "ZZ000001", company_name: "Example Ltd", linked: true, proven_at: null, director_match: true, had_insolvency: false, unlinked_at: null };

describe("what a profile says about a company link", () => {
  it("says plainly when nothing has been shown, even if a name matches", () => {
    expect(companyFact(f)).toMatchObject({ ok: false, title: "Not shown that this person runs Example Ltd" });
  });
  it("says what the letter showed and what it did not", () => {
    const s = companyFact({ ...f, proven_at: "2027-01-05T10:00:00Z", director_match: false });
    expect(s.detail).toContain("5 January 2027");
    expect(s.detail).toContain("No current director has a matching name");
    expect(s.limit).toContain("does not prove");
    expect(JSON.stringify(s).toLowerCase()).not.toContain("verified");
  });
  it("keeps insolvency history after unlinking", () => {
    expect(companyFact({ ...f, linked: false, had_insolvency: true, unlinked_at: "2027-01-05T10:00:00Z" })).toMatchObject({ ok: "warn", title: "Earlier company with insolvency history: Example Ltd (ZZ000001)" });
  });
});
