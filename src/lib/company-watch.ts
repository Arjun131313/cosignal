import type { SupabaseClient } from "@supabase/supabase-js";
import type { CompanyChange, CompanyChargeRow, CompanyOfficerRow, CompanyRow, Database, Json } from "./database.types";
import { mapCompaniesHouse, type MappedCheck } from "./companies-house/map";
import { DIRECTOR_ROLES } from "./companies-house/match";
import { CompaniesHouseBusyError, CompaniesHouseKeyError } from "./companies-house/read";
import type { ChBundle } from "./companies-house/types";
import { formatDate, humaniseStatus } from "./format";

/**
 * What is different between two reads of a company's public record. Facts from
 * the register only, and no names. The caller passes the server-only client in,
 * so the website and the nightly job share this.
 */

type Admin = SupabaseClient<Database>;
type Officer = Pick<CompanyOfficerRow, "officer_role" | "appointed_on" | "resigned_on">;
type Charge = Pick<CompanyChargeRow, "charge_ref" | "status" | "created_on" | "satisfied_on">;
type Company = Pick<CompanyRow, "status" | "source" | "has_insolvency_history" | "accounts_overdue">;
export type CompanyRead = { company: Company; officers: Officer[]; charges: Charge[] };

const satisfied = (c: Charge) => c.status === "satisfied" || c.status === "fully-satisfied";

/** Items whose key turns up more often now than before. Names are not compared, so a corrected spelling is not a new director. */
function added<T>(before: T[], after: T[], key: (x: T) => string): T[] {
  const left = new Map<string, number>();
  for (const x of before) left.set(key(x), (left.get(key(x)) ?? 0) + 1);
  return after.filter((x) => {
    const n = left.get(key(x)) ?? 0;
    left.set(key(x), n - 1);
    return n < 1;
  });
}

export function companyChanges(before: CompanyRead & { chargesRead: boolean }, after: CompanyRead): CompanyChange[] {
  // Test data and the real register are not two reads of the same thing.
  if (before.company.source !== after.company.source) return [];
  const out: CompanyChange[] = [];
  const add = (kind: CompanyChange["kind"], happened_on: string | null = null, detail: string | null = null) => out.push({ kind, detail, happened_on });

  if (before.company.status !== after.company.status) add("status_changed", null, after.company.status.slice(0, 60));
  if (!before.company.has_insolvency_history && after.company.has_insolvency_history) add("insolvency");
  if (before.company.accounts_overdue !== after.company.accounts_overdue) add(after.company.accounts_overdue ? "accounts_overdue" : "accounts_up_to_date");

  const directors = (r: CompanyRead) => r.officers.filter((o) => DIRECTOR_ROLES.has(o.officer_role));
  const resigned = (r: CompanyRead) => directors(r).filter((o) => o.resigned_on);
  for (const o of added(directors(before), directors(after), (x) => x.appointed_on ?? "")) if (!o.resigned_on) add("director_appointed", o.appointed_on);
  for (const o of added(resigned(before), resigned(after), (x) => `${x.appointed_on} ${x.resigned_on}`)) add("director_resigned", o.resigned_on);

  if (before.chargesRead) {
    const known = new Map(before.charges.map((c) => [c.charge_ref, c]));
    for (const c of after.charges) {
      const was = known.get(c.charge_ref);
      if (!was) add("charge_added", c.created_on);
      else if (!satisfied(was) && satisfied(c)) add("charge_satisfied", c.satisfied_on);
    }
  }
  return out;
}

export function changeLine(c: CompanyChange): string {
  const on = c.happened_on ? ` on ${formatDate(c.happened_on)}` : "";
  switch (c.kind) {
    case "charge_added":
      return `A charge was registered${c.happened_on ? `, created${on}` : ""}`;
    case "charge_satisfied":
      return `A charge was marked as satisfied (paid off or released)${on}`;
    case "insolvency":
      return "An insolvency record appeared";
    case "director_appointed":
      return `A director was appointed${on}`;
    case "director_resigned":
      return `A director left${on}`;
    case "accounts_overdue":
      return "The company's accounts became overdue";
    case "accounts_up_to_date":
      return "The company's accounts are no longer overdue";
    case "linked":
      return "The operator linked this company";
    case "unlinked":
      return "The operator unlinked this company, so we stopped reading its record";
    case "status_changed":
      return `The company's status changed to ${humaniseStatus(c.detail ?? "unknown").toLowerCase()}`;
  }
}

/** Saves one read with whatever changed since the last. Returns what went wrong, or null. */
export async function saveCompanyRead(admin: Admin, companyId: string, now: MappedCheck): Promise<string | null> {
  const [company, officers, charges] = await Promise.all([
    admin.from("companies").select("*").eq("id", companyId).single(),
    admin.from("company_officers").select("*").eq("company_id", companyId),
    admin.from("company_charges").select("*").eq("company_id", companyId),
  ]);
  if (company.error || officers.error || charges.error) return (company.error ?? officers.error ?? charges.error)!.message;
  const before = { company: company.data, officers: officers.data, charges: charges.data, chargesRead: company.data.charges_read_at !== null };
  // A company linked a moment ago has no officers or charges yet, so there is nothing to compare with.
  const changes = before.chargesRead || officers.data.length ? companyChanges(before, now) : [];
  const { error } = await admin.rpc("save_company_read", {
    p_company_id: companyId,
    p_company: now.company as unknown as Json,
    p_officers: now.officers as unknown as Json,
    p_charges: now.charges as unknown as Json,
    p_changes: changes as unknown as Json,
  });
  return error?.message ?? null;
}

/** One run of the watch. The database returns no companies while the switch is off. */
export async function watchCompanies(admin: Admin, read: (companyNumber: string) => Promise<ChBundle>, limit = 15): Promise<{ read: number; problems: string[] }> {
  const { data: due, error } = await admin.rpc("companies_to_watch", { p_limit: limit });
  if (error) return { read: 0, problems: [error.message] };
  let done = 0;
  const problems: string[] = [];
  for (const { company_id, company_number } of due ?? []) {
    try {
      const owner = await admin.from("companies").select("owner_id").eq("id", company_id).single();
      if (owner.error) throw new Error(owner.error.message);
      const profile = await admin.from("profiles").select("full_name").eq("id", owner.data.owner_id).single();
      if (profile.error) throw new Error(profile.error.message);
      const mapped = mapCompaniesHouse(await read(company_number), { ownerId: owner.data.owner_id, ownerName: profile.data.full_name ?? "", source: "companies_house", checkedAt: new Date().toISOString() });
      const problem = await saveCompanyRead(admin, company_id, mapped);
      if (problem) throw new Error(problem);
      done += 1;
    } catch (e) {
      problems.push(e instanceof Error ? e.message : "unknown problem");
      // With no working key, or too many questions asked, the rest would fail too.
      if (e instanceof CompaniesHouseKeyError || e instanceof CompaniesHouseBusyError) break;
    }
  }
  return { read: done, problems };
}
