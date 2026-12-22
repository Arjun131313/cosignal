import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CompaniesHouseBusyError, CompaniesHouseKeyError, CompaniesHouseUnavailableError, CompanyNotFoundError, fetchCompanyBundle } from "./client";

vi.mock("server-only", () => ({}));

const answer = (body: unknown, status = 200) => new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
const PROFILE = { company_name: "FICTIONAL TEST LTD", company_number: "ZZ009999", company_status: "active" };

/** The real service's answers, played back. Nothing here goes over the network. */
describe("reading Companies House in live mode", () => {
  const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();
  beforeEach(() => {
    vi.stubEnv("COMPANIES_HOUSE_MODE", "live");
    vi.stubEnv("COMPANIES_HOUSE_API_KEY", " test-key ");
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  it("asks for the four parts of the record with our key, and copes when there are no charges or insolvency", async () => {
    fetchMock.mockImplementation(async (url) => (url.endsWith("/company/ZZ009999") ? answer(PROFILE) : url.includes("/officers") ? answer({ items: [{ name: "EXAMPLE, Person" }] }) : answer("", 404)));
    const { bundle, mode } = await fetchCompanyBundle("ZZ009999");
    expect(mode).toBe("live");
    expect(bundle).toMatchObject({ profile: PROFILE, insolvency: null, charges: null });
    expect(bundle.officers.items).toHaveLength(1);
    expect(fetchMock.mock.calls.map(([u]) => new URL(u).pathname).sort()).toEqual(["/company/ZZ009999", "/company/ZZ009999/charges", "/company/ZZ009999/insolvency", "/company/ZZ009999/officers"]);
    expect(fetchMock.mock.calls[0][1].headers).toMatchObject({ Authorization: `Basic ${Buffer.from("test-key:").toString("base64")}` });
  });

  it.each([
    [404, CompanyNotFoundError],
    [401, CompaniesHouseKeyError],
    [403, CompaniesHouseKeyError],
    [429, CompaniesHouseBusyError],
    [500, CompaniesHouseUnavailableError],
  ])("tells a %i answer apart", async (status, kind) => {
    fetchMock.mockImplementation(async () => answer("", status));
    await expect(fetchCompanyBundle("ZZ009999")).rejects.toBeInstanceOf(kind);
  });

  it("copes with no connection and with a page that is not data", async () => {
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    await expect(fetchCompanyBundle("ZZ009999")).rejects.toBeInstanceOf(CompaniesHouseUnavailableError);
    fetchMock.mockResolvedValueOnce(answer("<html>"));
    await expect(fetchCompanyBundle("ZZ009999")).rejects.toBeInstanceOf(CompaniesHouseUnavailableError);
  });
});
