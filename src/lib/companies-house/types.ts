/**
 * Subset of the Companies House Public Data API shapes that we read.
 * Field names checked on 17 December 2026 against the resource pages at
 * developer-specs.company-information.service.gov.uk (companyProfile,
 * officerList, companyInsolvency, chargeList). Everything not listed is ignored.
 */

export type ChAddress = {
  premises?: string;
  address_line_1?: string;
  address_line_2?: string;
  locality?: string;
  region?: string;
  postal_code?: string;
  country?: string;
  care_of?: string;
  po_box?: string;
};

export type ChCompanyProfile = {
  company_name: string;
  company_number: string;
  company_status?: string;
  date_of_creation?: string;
  /** VERIFY: name taken from the companyProfile resource, not shown in the excerpt we read. Widely used and documented as registered_office_address. */
  registered_office_address?: ChAddress;
  sic_codes?: string[];
  has_insolvency_history?: boolean; // documented as deprecated in favour of links.insolvency
  has_charges?: boolean; // documented as deprecated in favour of links.charges
  accounts?: {
    overdue?: boolean;
    last_accounts?: { made_up_to?: string };
    next_accounts?: { overdue?: boolean; due_on?: string };
  };
  links?: { insolvency?: string; charges?: string; officers?: string };
};

export type ChOfficer = {
  name: string;
  officer_role: string;
  appointed_on?: string;
  resigned_on?: string;
};

export type ChOfficerList = {
  items?: ChOfficer[];
  active_count?: number;
  resigned_count?: number;
  total_results?: number;
};

export type ChInsolvency = {
  status?: string[] | string;
  cases?: { type?: string; number?: string; dates?: { date?: string; type?: string }[] }[];
};

export type ChChargeList = {
  total_count?: number;
  satisfied_count?: number;
  part_satisfied_count?: number;
  items?: ChCharge[];
};

/** Checked against the chargeList resource on 22 December 2026. */
export type ChCharge = {
  id?: string;
  charge_code?: string;
  charge_number?: number;
  status?: string;
  created_on?: string;
  delivered_on?: string;
  satisfied_on?: string;
  persons_entitled?: { name?: string }[];
};

/** Everything one check reads, before mapping to our tables. */
export type ChBundle = {
  profile: ChCompanyProfile;
  officers: ChOfficerList;
  /** null when Companies House returns 404 (no insolvency record). */
  insolvency: ChInsolvency | null;
  /** null when Companies House returns 404 (no charges registered). */
  charges: ChChargeList | null;
};
