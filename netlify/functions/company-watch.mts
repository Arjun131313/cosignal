import { createClient } from "@supabase/supabase-js";
import { readCompany } from "../../src/lib/companies-house/read";
import { watchCompanies } from "../../src/lib/company-watch";
import type { Database } from "../../src/lib/database.types";
import { resolveCompaniesHouseMode } from "../../src/lib/env";

/**
 * Reads the public record of operators with open loans again, a few companies
 * at a time, and tells their lenders if something changed. Does nothing unless
 * real Companies House checks are on AND the company_watch switch is on (it is
 * off). Runs on the published site only. Logs counts, never names or numbers.
 */
export default async function companyWatch() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const { COMPANIES_HOUSE_MODE, COMPANIES_HOUSE_API_KEY } = process.env;
  if (!url || !key || !COMPANIES_HOUSE_API_KEY || resolveCompaniesHouseMode({ COMPANIES_HOUSE_MODE, COMPANIES_HOUSE_API_KEY }) !== "live") {
    console.log("company watch: not set up, nothing done");
    return;
  }
  const admin = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  const { read, problems } = await watchCompanies(admin, (n) => readCompany(n, COMPANIES_HOUSE_API_KEY));
  console.log("company watch:", JSON.stringify({ read, problems: problems.length }));
  // Shown as a failed run in Netlify. Each company is tried once a day at most.
  if (problems.length) throw new Error(`company watch had problems: ${problems.join("; ")}`);
}

export const config = { schedule: "40 1-6 * * *" };
