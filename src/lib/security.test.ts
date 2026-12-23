import { describe, expect, it } from "vitest";
import type { LoanCompanyRecord, LoanSecurityRow } from "./database.types";
import { describeSecurity, registerFinding, securityNow } from "./security";

const row = (id: number, party: LoanSecurityRow["party"], kinds: LoanSecurityRow["kinds"], charge_on: string | null = null): LoanSecurityRow => ({ id, deal_id: "d", party, kinds, charge_on, created_at: "" });

describe("what secures a loan", () => {
  it("uses the latest line from each side and compares kinds and date", () => {
    expect(securityNow([row(1, "operator", ["none"])]).same).toBeNull();
    const rows = [row(1, "operator", ["none"]), row(2, "investor", ["personal_guarantee", "first_charge"], "2026-06-10"), row(3, "operator", ["first_charge", "personal_guarantee"], "2026-06-10")];
    expect(securityNow(rows).same).toBe(true);
    expect(securityNow([...rows, row(4, "investor", ["first_charge"], "2026-06-10")]).same).toBe(false);
    expect(describeSecurity(rows[1])).toBe("First charge, personal guarantee; charge or debenture signed 10 June 2026");
  });
});

describe("what the register shows", () => {
  const base: LoanCompanyRecord = {
    company_name: "MADE UP LTD", company_number: "ZZ000006", status: "active", source: "fixture", checked_at: "2026-07-20T10:00:00Z", charges_read: true, watching: false,
    insolvency: false, accounts_overdue: false, charge_on: "2026-06-10", date_changed: false, found_created_on: null, found_delivered_on: null, found_status: null, lender_named: null, other_outstanding: 0,
  };
  it("never calls a charge missing before the 21 days are up", () => {
    expect(registerFinding({ ...base, checked_at: "2026-07-01T10:00:00Z" })).toMatchObject({ tone: "waiting", text: expect.stringContaining("by 1 July 2026") });
    expect(registerFinding({ ...base, checked_at: "2026-07-02T10:00:00Z" }).tone).toBe("missing");
  });
  it("waits when the charges were never read or the dates do not agree", () => {
    expect(registerFinding({ ...base, charges_read: false }).tone).toBe("waiting");
    expect(registerFinding({ ...base, charge_on: null }).tone).toBe("waiting");
    expect(registerFinding({ ...base, date_changed: true }).text).toMatch(/^One of you has since changed the date/);
  });
  it("says whether the lender's name is on the charge it found", () => {
    const found = { ...base, found_created_on: "2026-06-12", found_status: "outstanding", lender_named: true };
    expect(registerFinding(found).text).toContain("A name matching the investor's is on it");
    expect(registerFinding({ ...found, lender_named: false }).text).toContain("did not find the investor's name");
    expect(registerFinding({ ...found, found_status: "fully-satisfied" }).text).toContain("paid off or released");
  });
});
