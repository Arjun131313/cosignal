import type { ChBundle } from "./types";

/**
 * FICTIONAL companies for development and tests. None of these names,
 * people or addresses are real. Numbers use the ZZ0000xx pattern agreed for
 * fixtures: Companies House does not issue the "ZZ" prefix, so they can never
 * collide with a real company. They are never sent to Companies House.
 */
export const FIXTURE_COMPANIES: Record<string, ChBundle> = {
  ZZ000001: {
    profile: {
      company_name: "FICTIONAL HARBOURSIDE HOMES LTD",
      company_number: "ZZ000001",
      company_status: "active",
      date_of_creation: "2016-04-11",
      registered_office_address: {
        premises: "Unit 1",
        address_line_1: "1 Example Quay",
        locality: "Exampleton",
        postal_code: "ZZ1 1ZZ",
        country: "England",
      },
      sic_codes: ["41100", "68100"],
      has_insolvency_history: false,
      has_charges: true,
      accounts: { overdue: false, last_accounts: { made_up_to: "2026-03-31" }, next_accounts: { overdue: false, due_on: "2027-12-31" } },
    },
    officers: {
      active_count: 2,
      resigned_count: 1,
      items: [
        { name: "TESTER, Alex Jordan", officer_role: "director", appointed_on: "2016-04-11" },
        { name: "SAMPLE, Morgan", officer_role: "director", appointed_on: "2019-09-02" },
        { name: "FORMER, Casey", officer_role: "secretary", appointed_on: "2016-04-11", resigned_on: "2020-01-31" },
      ],
    },
    insolvency: null,
    charges: { total_count: 2, satisfied_count: 1, part_satisfied_count: 0, items: [{ status: "outstanding", created_on: "2022-05-06" }, { status: "fully-satisfied", created_on: "2017-02-01", satisfied_on: "2021-08-19" }] },
  },
  ZZ000002: {
    profile: {
      company_name: "PRETEND PROPERTY PARTNERS LTD",
      company_number: "ZZ000002",
      company_status: "active",
      date_of_creation: "2021-10-01",
      registered_office_address: { address_line_1: "2 Placeholder Street", locality: "Sampleford", postal_code: "ZZ2 2ZZ", country: "Wales" },
      sic_codes: ["68209"],
      has_insolvency_history: false,
      has_charges: false,
      accounts: { overdue: true, last_accounts: { made_up_to: "2024-09-30" }, next_accounts: { overdue: true, due_on: "2026-06-30" } },
    },
    officers: {
      active_count: 1,
      items: [{ name: "EXAMPLE, Riley", officer_role: "director", appointed_on: "2021-10-01" }],
    },
    insolvency: null,
    charges: null,
  },
  ZZ000003: {
    profile: {
      company_name: "IMAGINARY DEVELOPMENTS LTD",
      company_number: "ZZ000003",
      company_status: "liquidation",
      date_of_creation: "2012-02-14",
      registered_office_address: { address_line_1: "c/o Made-up Insolvency Practitioners", address_line_2: "3 Nowhere Road", locality: "Fakesbury", postal_code: "ZZ3 3ZZ" },
      sic_codes: ["41202"],
      has_insolvency_history: true,
      has_charges: true,
      accounts: { overdue: true, last_accounts: { made_up_to: "2023-12-31" } },
    },
    officers: {
      active_count: 1,
      resigned_count: 1,
      items: [
        { name: "DEMO, Jamie", officer_role: "director", appointed_on: "2012-02-14" },
        { name: "TESTER, Alex Jordan", officer_role: "director", appointed_on: "2012-02-14", resigned_on: "2018-06-30" },
      ],
    },
    insolvency: { status: ["liquidation"], cases: [{ type: "creditors-voluntary-liquidation", number: "1", dates: [{ type: "wound-up-on", date: "2025-11-03" }] }] },
    charges: { total_count: 1, satisfied_count: 0, items: [{ status: "outstanding", created_on: "2019-03-12" }] },
  },
  ZZ000004: {
    profile: {
      company_name: "NOTREAL BUILD AND LET LTD",
      company_number: "ZZ000004",
      company_status: "dissolved",
      date_of_creation: "2010-07-07",
      registered_office_address: { address_line_1: "4 Fictional Lane", locality: "Mocktown", postal_code: "ZZ4 4ZZ" },
      sic_codes: ["68100"],
      has_insolvency_history: false,
      has_charges: false,
      accounts: { overdue: false, last_accounts: { made_up_to: "2019-07-31" } },
    },
    officers: { active_count: 0, items: [{ name: "PLACEHOLDER, Sam", officer_role: "director", appointed_on: "2010-07-07", resigned_on: "2021-02-01" }] },
    insolvency: null,
    charges: null,
  },
  ZZ000005: {
    profile: {
      company_name: "FICTIONAL ORCHARD LETTINGS LTD",
      company_number: "ZZ000005",
      company_status: "active",
      date_of_creation: "2018-05-14",
      registered_office_address: { address_line_1: "5 Invented Row", locality: "Pretendham", postal_code: "ZZ5 5ZZ", country: "England" },
      sic_codes: ["68209"],
      has_insolvency_history: false,
      has_charges: false,
      accounts: { overdue: false, last_accounts: { made_up_to: "2026-05-31" }, next_accounts: { overdue: false, due_on: "2028-02-29" } },
    },
    officers: { active_count: 1, items: [{ name: "PROOF, Pat", officer_role: "director", appointed_on: "2018-05-14" }] },
    insolvency: null,
    charges: null,
  },
  ZZ000006: {
    profile: {
      company_name: "MAKE BELIEVE CONVERSIONS LTD",
      company_number: "ZZ000006",
      company_status: "active",
      date_of_creation: "2018-05-14",
      registered_office_address: { address_line_1: "6 Invented Row", locality: "Pretendham", postal_code: "ZZ6 6ZZ", country: "England" },
      sic_codes: ["41100"],
      has_insolvency_history: false,
      has_charges: true,
      accounts: { overdue: false, last_accounts: { made_up_to: "2026-05-31" }, next_accounts: { overdue: false, due_on: "2028-02-29" } },
    },
    officers: { active_count: 1, items: [{ name: "EXAMPLE, Frankie", officer_role: "director", appointed_on: "2018-05-14" }] },
    insolvency: null,
    charges: {
      total_count: 2,
      satisfied_count: 0,
      items: [
        { charge_code: "ZZ0000060002", charge_number: 2, status: "outstanding", created_on: "2026-06-12", delivered_on: "2026-06-19", persons_entitled: [{ name: "Una Made-Up Lender" }] },
        { charge_code: "ZZ0000060001", charge_number: 1, status: "outstanding", created_on: "2020-01-15", delivered_on: "2020-01-22", persons_entitled: [{ name: "Entirely Fictional Lending Ltd" }] },
      ],
    },
  },
};

export function getFixtureBundle(companyNumber: string): ChBundle | null {
  return FIXTURE_COMPANIES[companyNumber] ?? null;
}
