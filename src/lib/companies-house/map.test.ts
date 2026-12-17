import { describe, expect, it } from "vitest";
import { FIXTURE_COMPANIES, getFixtureBundle } from "./fixtures";
import { checkStatusFor, expiryFrom, formatAddress, mapCompaniesHouse } from "./map";

const opts = { ownerId: "00000000-0000-4000-8000-000000000001", ownerName: "Alex Tester", source: "fixture" as const, checkedAt: "2027-03-03T10:00:00.000Z" };

describe("mapCompaniesHouse", () => {
  it("maps an active fixture company to the companies contract", () => {
    const { company } = mapCompaniesHouse(getFixtureBundle("ZZ000001")!, opts);
    expect(company).toEqual({
      owner_id: opts.ownerId,
      company_number: "ZZ000001",
      name: "FICTIONAL HARBOURSIDE HOMES LTD",
      status: "active",
      incorporated_on: "2016-04-11",
      registered_address: {
        premises: "Unit 1",
        address_line_1: "1 Example Quay",
        address_line_2: null,
        locality: "Exampleton",
        region: null,
        postal_code: "ZZ1 1ZZ",
        country: "England",
      },
      sic_codes: ["41100", "68100"],
      has_insolvency_history: false,
      has_charges: true,
      accounts_overdue: false,
      last_accounts_made_up_to: "2026-03-31",
      source: "fixture",
      checked_at: opts.checkedAt,
    });
    expect(company.company_number).toMatch(/^[A-Z0-9]{8}$/);
  });

  it("maps officers, keeping resigned ones, and flags only active directors whose name matches", () => {
    const r = mapCompaniesHouse(getFixtureBundle("ZZ000001")!, opts);
    expect(r.officers).toHaveLength(3);
    expect(r.officers.filter((o) => o.matches_owner).map((o) => o.name)).toEqual(["TESTER, Alex Jordan"]);
    expect(r.possibleDirectorMatch).toBe(true);
    expect(r.activeDirectorCount).toBe(2);
    expect(r.outstandingCharges).toBe(1);
  });

  it("does not match a director who has resigned", () => {
    const r = mapCompaniesHouse(getFixtureBundle("ZZ000003")!, opts);
    expect(r.possibleDirectorMatch).toBe(false);
    expect(r.officers.find((o) => o.name === "TESTER, Alex Jordan")?.resigned_on).toBe("2018-06-30");
  });

  it("detects insolvency from the insolvency resource even if the profile flag is missing", () => {
    const bundle = structuredClone(getFixtureBundle("ZZ000003")!);
    delete bundle.profile.has_insolvency_history;
    const { company } = mapCompaniesHouse(bundle, opts);
    expect(company.has_insolvency_history).toBe(true);
    expect(company.status).toBe("liquidation");
  });

  it("treats overdue next accounts as overdue", () => {
    const { company } = mapCompaniesHouse(getFixtureBundle("ZZ000002")!, opts);
    expect(company.accounts_overdue).toBe(true);
    expect(company.has_charges).toBe(false);
  });

  it("copes with missing optional fields", () => {
    const { company, officers } = mapCompaniesHouse(
      { profile: { company_name: "MINIMAL TEST LTD", company_number: "zz000099" }, officers: {}, insolvency: null, charges: null },
      opts,
    );
    expect(company.company_number).toBe("ZZ000099");
    expect(company.status).toBe("unknown");
    expect(company.registered_address).toBeNull();
    expect(company.sic_codes).toEqual([]);
    expect(company.has_charges).toBe(false);
    expect(officers).toEqual([]);
  });

  it("every fixture is fictional and well formed", () => {
    for (const [num, b] of Object.entries(FIXTURE_COMPANIES)) {
      expect(num).toMatch(/^ZZ\d{6}$/);
      expect(b.profile.company_number).toBe(num);
      expect(b.profile.registered_office_address?.postal_code).toMatch(/^ZZ/);
    }
  });
});

describe("check status and expiry", () => {
  it("passes only active companies", () => {
    expect(checkStatusFor({ status: "active" })).toBe("passed");
    expect(checkStatusFor({ status: "dissolved" })).toBe("failed");
    expect(checkStatusFor({ status: "liquidation" })).toBe("failed");
  });
  it("expires 90 days after the check", () => {
    expect(expiryFrom("2027-03-03T10:00:00.000Z")).toBe("2027-06-01T10:00:00.000Z");
  });
  it("formats an address on one line", () => {
    expect(formatAddress({ address_line_1: "2 Placeholder Street", locality: "Sampleford", postal_code: "ZZ2 2ZZ" })).toBe("2 Placeholder Street, Sampleford, ZZ2 2ZZ");
    expect(formatAddress(null)).toBe("Not recorded");
  });
});
