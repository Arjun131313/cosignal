import { describe, expect, it, vi } from "vitest";
import { getFixtureBundle } from "./companies-house/fixtures";
import { CompaniesHouseBusyError, CompanyNotFoundError } from "./companies-house/read";
import { changeLine, companyChanges, watchCompanies, type CompanyRead } from "./company-watch";

const read = (over: Partial<CompanyRead["company"]> = {}, rest: Partial<CompanyRead> = {}): CompanyRead => ({
  company: { status: "active", source: "companies_house", has_insolvency_history: false, accounts_overdue: false, ...over },
  officers: [{ officer_role: "director", appointed_on: "2020-01-01", resigned_on: null }],
  charges: [{ charge_ref: "A", status: "outstanding", created_on: "2021-01-01", satisfied_on: null }],
  ...rest,
});
const before = { ...read(), chargesRead: true };
const kinds = (after: CompanyRead, was = before) => companyChanges(was, after).map((c) => c.kind);

describe("what changed on a company's record", () => {
  it("says nothing when nothing changed, or when test data is replaced by the real register", () => {
    expect(kinds(read())).toEqual([]);
    expect(kinds(read({ source: "fixture", status: "liquidation" }))).toEqual([]);
  });
  it("notices status, insolvency and accounts", () => {
    expect(kinds(read({ status: "liquidation", has_insolvency_history: true, accounts_overdue: true }))).toEqual(["status_changed", "insolvency", "accounts_overdue"]);
  });
  it("notices directors joining and leaving, and ignores secretaries", () => {
    const after = read({}, { officers: [{ officer_role: "director", appointed_on: "2020-01-01", resigned_on: "2026-11-01" }, { officer_role: "director", appointed_on: "2026-11-01", resigned_on: null }, { officer_role: "secretary", appointed_on: "2026-11-02", resigned_on: null }] });
    expect(companyChanges(before, after)).toEqual([
      { kind: "director_appointed", detail: null, happened_on: "2026-11-01" },
      { kind: "director_resigned", detail: null, happened_on: "2026-11-01" },
    ]);
  });
  it("notices a new charge and one paid off, but not on the first read of the charges", () => {
    const after = read({}, { charges: [{ charge_ref: "A", status: "fully-satisfied", created_on: "2021-01-01", satisfied_on: "2026-12-01" }, { charge_ref: "B", status: "outstanding", created_on: "2026-12-02", satisfied_on: null }] });
    expect(kinds(after)).toEqual(["charge_satisfied", "charge_added"]);
    expect(kinds(after, { ...before, chargesRead: false })).toEqual([]);
    expect(changeLine({ kind: "charge_added", detail: null, happened_on: "2026-12-02" })).toBe("A charge was registered, created on 2 December 2026");
  });
});

describe("the nightly run", () => {
  function admin(due: number) {
    const rpc = vi.fn(async (name: string) => ({ data: name === "companies_to_watch" ? Array.from({ length: due }, (_, i) => ({ company_id: `c${i}`, company_number: "ZZ000006" })) : null, error: null }));
    const row = { owner_id: "u", full_name: "Someone Made-Up", status: "active", source: "companies_house", has_insolvency_history: false, accounts_overdue: false, charges_read_at: "2026-12-01" };
    const eq = () => Object.assign(Promise.resolve({ data: [], error: null }), { single: async () => ({ data: row, error: null }) });
    return { rpc, client: { rpc, from: () => ({ select: () => ({ eq }) }) } as unknown as Parameters<typeof watchCompanies>[0] };
  }
  const bundle = getFixtureBundle("ZZ000006")!;
  it("reads nothing when the database gives it nothing to read", async () => {
    const reader = vi.fn();
    expect(await watchCompanies(admin(0).client, reader)).toEqual({ read: 0, problems: [] });
    expect(reader).not.toHaveBeenCalled();
  });
  it("saves each read, passes over a missing company and stops when Companies House is busy", async () => {
    const a = admin(4);
    const reader = vi.fn().mockResolvedValueOnce(bundle).mockRejectedValueOnce(new CompanyNotFoundError("gone")).mockRejectedValueOnce(new CompaniesHouseBusyError("busy"));
    expect(await watchCompanies(a.client, reader)).toEqual({ read: 1, problems: ["gone", "busy"] });
    expect(reader).toHaveBeenCalledTimes(3);
    expect(a.rpc.mock.calls.filter(([n]) => n === "save_company_read")).toHaveLength(1);
  });
});
