import type { ChBundle, ChChargeList, ChCompanyProfile, ChInsolvency, ChOfficerList } from "./types";

/**
 * Asks Companies House for one company. Takes the key as an argument and reads
 * no settings, so the nightly job can use it as well as the website.
 */
const API_BASE = "https://api.company-information.service.gov.uk";

export class CompanyNotFoundError extends Error {}
export class CompaniesHouseUnavailableError extends Error {}
/** Our key is missing, wrong or switched off. Only we can fix it. */
export class CompaniesHouseKeyError extends Error {}
/** We have asked too often in the last 5 minutes. */
export class CompaniesHouseBusyError extends Error {}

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

/** Profile, officers, insolvency and charges, from the real service. */
export async function readCompany(companyNumber: string, apiKey: string): Promise<ChBundle> {
  const key = apiKey.trim();
  const n = encodeURIComponent(companyNumber);
  const profile = await getJson<ChCompanyProfile>(`/company/${n}`, key);
  const [officers, insolvency, charges] = await Promise.all([
    getJson<ChOfficerList>(`/company/${n}/officers?items_per_page=100`, key, true),
    getJson<ChInsolvency>(`/company/${n}/insolvency`, key, true),
    getJson<ChChargeList>(`/company/${n}/charges?items_per_page=100`, key, true),
  ]);
  return { profile, officers: officers ?? { items: [] }, insolvency, charges };
}
