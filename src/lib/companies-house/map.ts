import type { CompanyChargeRow, CompanyOfficerRow, CompanyRow, CompanySource, RegisteredAddress } from "../database.types";
import { isActiveDirector, namesMatch } from "./match";
import type { ChAddress, ChBundle } from "./types";

export type MappedCompany = Omit<CompanyRow, "id" | "charges_read_at" | "watch_tried_at" | "proven_at">;
export type MappedOfficer = Omit<CompanyOfficerRow, "id" | "company_id">;
export type MappedCharge = Omit<CompanyChargeRow, "id" | "company_id">;

export type MappedCheck = {
  company: MappedCompany;
  officers: MappedOfficer[];
  charges: MappedCharge[];
  /** At least one active director's name matches the member's name. Staff still review it. */
  possibleDirectorMatch: boolean;
  activeDirectorCount: number;
  outstandingCharges: number | null;
};

function mapAddress(a: ChAddress | undefined): RegisteredAddress | null {
  if (!a) return null;
  const out: RegisteredAddress = {
    premises: a.premises ?? null,
    address_line_1: a.address_line_1 ?? null,
    address_line_2: a.address_line_2 ?? null,
    locality: a.locality ?? null,
    region: a.region ?? null,
    postal_code: a.postal_code ?? null,
    country: a.country ?? null,
  };
  return Object.values(out).some(Boolean) ? out : null;
}

export function formatAddress(a: RegisteredAddress | null | undefined): string {
  if (!a) return "Not recorded";
  return [a.premises, a.address_line_1, a.address_line_2, a.locality, a.region, a.postal_code, a.country].filter(Boolean).join(", ") || "Not recorded";
}

/**
 * Maps one Companies House read (or fixture) to our companies and
 * company_officers rows. Pure: no network, no database.
 */
export function mapCompaniesHouse(
  bundle: ChBundle,
  opts: { ownerId: string; ownerName: string; source: CompanySource; checkedAt: string },
): MappedCheck {
  const p = bundle.profile;
  const insolvencyCases = bundle.insolvency?.cases?.length ?? 0;
  const chargeCount = bundle.charges?.total_count ?? bundle.charges?.items?.length ?? 0;
  const outstanding = bundle.charges
    ? (bundle.charges.items ?? []).filter((c) => c.status === "outstanding" || c.status === "part-satisfied").length
    : null;

  const company: MappedCompany = {
    owner_id: opts.ownerId,
    company_number: p.company_number.toUpperCase(),
    name: p.company_name,
    status: p.company_status ?? "unknown",
    incorporated_on: p.date_of_creation ?? null,
    registered_address: mapAddress(p.registered_office_address),
    sic_codes: p.sic_codes ?? [],
    // The profile flags are deprecated upstream, so we also look at the insolvency and charges resources.
    has_insolvency_history: Boolean(p.has_insolvency_history) || insolvencyCases > 0,
    has_charges: Boolean(p.has_charges) || chargeCount > 0,
    accounts_overdue: Boolean(p.accounts?.overdue) || Boolean(p.accounts?.next_accounts?.overdue),
    last_accounts_made_up_to: p.accounts?.last_accounts?.made_up_to ?? null,
    source: opts.source,
    checked_at: opts.checkedAt,
  };

  const officers: MappedOfficer[] = (bundle.officers.items ?? []).map((o) => {
    const active = isActiveDirector(o);
    return {
      name: o.name,
      officer_role: o.officer_role,
      appointed_on: o.appointed_on ?? null,
      resigned_on: o.resigned_on ?? null,
      matches_owner: active && namesMatch(opts.ownerName, o.name),
    };
  });

  // Older charges have no code, only a number that counts up within the company.
  const charges: MappedCharge[] = (bundle.charges?.items ?? []).map((c, i) => ({
    charge_ref: c.charge_code ?? (c.charge_number ? `number ${c.charge_number}` : (c.id ?? `created ${c.created_on ?? i}`)),
    status: c.status ?? "unknown",
    created_on: c.created_on ?? null,
    delivered_on: c.delivered_on ?? null,
    satisfied_on: c.satisfied_on ?? null,
    persons_entitled: (c.persons_entitled ?? []).flatMap((x) => (x.name ? [x.name] : [])),
  }));

  return {
    company,
    officers,
    charges,
    possibleDirectorMatch: officers.some((o) => o.matches_owner),
    activeDirectorCount: officers.filter((o) => isActiveDirector(o)).length,
    outstandingCharges: outstanding,
  };
}

/** A company check "passes" only in the narrow sense that the record was read and the company is active. */
export function checkStatusFor(company: Pick<MappedCompany, "status">): "passed" | "failed" {
  return company.status === "active" ? "passed" : "failed";
}

export const COMPANY_CHECK_VALID_DAYS = 90;

export function expiryFrom(checkedAt: string, days = COMPANY_CHECK_VALID_DAYS): string {
  const d = new Date(checkedAt);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString();
}
