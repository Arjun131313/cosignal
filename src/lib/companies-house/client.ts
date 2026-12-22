import "server-only";
import { resolveCompaniesHouseMode, type CompaniesHouseMode } from "../env";
import { getFixtureBundle } from "./fixtures";
import { CompanyNotFoundError, readCompany } from "./read";
import type { ChBundle } from "./types";

export { CompaniesHouseBusyError, CompaniesHouseKeyError, CompaniesHouseUnavailableError, CompanyNotFoundError } from "./read";

export function companiesHouseMode(): CompaniesHouseMode {
  return resolveCompaniesHouseMode({
    COMPANIES_HOUSE_MODE: process.env.COMPANIES_HOUSE_MODE,
    COMPANIES_HOUSE_API_KEY: process.env.COMPANIES_HOUSE_API_KEY,
  });
}

/** Reads one company. Uses fictional fixtures unless live mode is configured. */
export async function fetchCompanyBundle(companyNumber: string): Promise<{ bundle: ChBundle; mode: CompaniesHouseMode }> {
  const mode = companiesHouseMode();
  if (mode === "fixture") {
    const bundle = getFixtureBundle(companyNumber);
    if (!bundle) throw new CompanyNotFoundError("No fictional test company with that number.");
    return { bundle, mode };
  }
  return { bundle: await readCompany(companyNumber, process.env.COMPANIES_HOUSE_API_KEY!), mode };
}
