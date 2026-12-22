import "server-only";
import { resolveCompaniesHouseMode, type CompaniesHouseMode } from "../env";
import { getFixtureBundle } from "./fixtures";
import type { ChBundle, ChChargeList, ChCompanyProfile, ChInsolvency, ChOfficerList } from "./types";

const API_BASE = "https://api.company-information.service.gov.uk";

export class CompanyNotFoundError extends Error {}
export class CompaniesHouseUnavailableError extends Error {}
/** Our key is missing, wrong or switched off. Only we can fix it. */
export class CompaniesHouseKeyError extends Error {}
/** We have asked too often in the last 5 minutes. */
export class CompaniesHouseBusyError extends Error {}

export function companiesHouseMode(): CompaniesHouseMode {
  return resolveCompaniesHouseMode({
    COMPANIES_HOUSE_MODE: process.env.COMPANIES_HOUSE_MODE,
    COMPANIES_HOUSE_API_KEY: process.env.COMPANIES_HOUSE_API_KEY,
  });
}

async function getJson<T>(path: string, key: string, allow404: true): Promise<T | null>;
async function getJson<T>(path: string, key: string, allow404?: false): Promise<T>;
async function getJson<T>(path: string, key: string, allow404 = false): Promise<T | null> {
  // Basic auth: the API key is the user name and the password is empty.
  const auth = Buffer.from(`${key}:`).toString("base64");
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      headers: { Authorization: `Basic ${auth}`, Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new CompaniesHouseUnavailableError("Companies House could not be reached.");
  }
  if (res.status === 404) {
    if (allow404) return null;
    throw new CompanyNotFoundError("No company with that number.");
  }
  if (res.status === 401 || res.status === 403) throw new CompaniesHouseKeyError(`Companies House returned ${res.status}.`);
  if (res.status === 429) throw new CompaniesHouseBusyError("Too many requests.");
  if (!res.ok) throw new CompaniesHouseUnavailableError(`Companies House returned ${res.status}.`);
  try {
    return (await res.json()) as T;
  } catch {
    throw new CompaniesHouseUnavailableError("Companies House sent something we could not read.");
  }
}

/** Reads profile, officers, insolvency and charges. Uses fictional fixtures unless live mode is configured. */
export async function fetchCompanyBundle(companyNumber: string): Promise<{ bundle: ChBundle; mode: CompaniesHouseMode }> {
  const mode = companiesHouseMode();
  if (mode === "fixture") {
    const bundle = getFixtureBundle(companyNumber);
    if (!bundle) throw new CompanyNotFoundError("No fictional test company with that number.");
    return { bundle, mode };
  }
  const key = process.env.COMPANIES_HOUSE_API_KEY!.trim();
  const n = encodeURIComponent(companyNumber);
  const profile = await getJson<ChCompanyProfile>(`/company/${n}`, key);
  const [officers, insolvency, charges] = await Promise.all([
    getJson<ChOfficerList>(`/company/${n}/officers?items_per_page=100`, key, true),
    getJson<ChInsolvency>(`/company/${n}/insolvency`, key, true),
    getJson<ChChargeList>(`/company/${n}/charges`, key, true),
  ]);
  return { bundle: { profile, officers: officers ?? { items: [] }, insolvency, charges }, mode };
}
