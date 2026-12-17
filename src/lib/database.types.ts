/**
 * Hand-written types for the stage 1 database contract, checked against
 * supabase/migrations/20261217000001_stage1.sql. Keep in step with the
 * migrations (owned by the database work). When a Supabase project
 * exists, regenerate with `supabase gen types typescript` and compare.
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type MemberRole = "investor" | "operator" | "builder";
export type StaffRole = "admin" | "reviewer";
export type VerificationKind = "identity" | "company" | "proof_of_funds";
export type VerificationStatus = "pending" | "passed" | "failed" | "expired";
export type CompanySource = "companies_house" | "fixture";

export type RegisteredAddress = {
  premises?: string | null;
  address_line_1?: string | null;
  address_line_2?: string | null;
  locality?: string | null;
  region?: string | null;
  postal_code?: string | null;
  country?: string | null;
};

export type ProfileRow = {
  id: string;
  full_name: string | null;
  country: string | null;
  location: string | null;
  bio: string | null;
  phone_verified: boolean;
  created_at: string;
  updated_at: string;
};

export type MemberRoleRow = { user_id: string; role: MemberRole; created_at?: string | null };
export type StaffRoleRow = { user_id: string; role: StaffRole };

export type CompanyRow = {
  id: string;
  owner_id: string;
  company_number: string;
  name: string;
  status: string;
  incorporated_on: string | null;
  registered_address: RegisteredAddress | null;
  sic_codes: string[] | null;
  has_insolvency_history: boolean;
  has_charges: boolean;
  accounts_overdue: boolean;
  last_accounts_made_up_to: string | null;
  source: CompanySource;
  checked_at: string;
};

export type CompanyOfficerRow = {
  id: string;
  company_id: string | null;
  name: string;
  officer_role: string;
  appointed_on: string | null;
  resigned_on: string | null;
  matches_owner: boolean;
};

export type VerificationCheckRow = {
  id: string;
  user_id: string;
  kind: VerificationKind;
  status: VerificationStatus;
  provider: string;
  provider_ref: string | null;
  checked_at: string | null;
  expires_at: string | null;
  created_at?: string | null;
};

export type OperatorPublicProfileRow = {
  id: string;
  full_name: string | null;
  location: string | null;
  bio: string | null;
  company_name: string | null;
  company_number: string | null;
  company_status: string | null;
  has_insolvency_history: boolean | null;
  accounts_overdue: boolean | null;
  company_source: "companies_house" | "fixture" | null;
  company_checked_at: string | null;
};

type Table<Row, Insert, Update> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      profiles: Table<
        ProfileRow,
        Partial<Omit<ProfileRow, "id">> & { id: string },
        Partial<Pick<ProfileRow, "full_name" | "country" | "location" | "bio">>
      >;
      member_roles: Table<MemberRoleRow, MemberRoleRow, Partial<MemberRoleRow>>;
      staff_roles: Table<StaffRoleRow, StaffRoleRow, Partial<StaffRoleRow>>;
      companies: Table<
        CompanyRow,
        Omit<CompanyRow, "id"> & { id?: string },
        Partial<Omit<CompanyRow, "id">>
      >;
      company_officers: Table<
        CompanyOfficerRow,
        Omit<CompanyOfficerRow, "id"> & { id?: string },
        Partial<Omit<CompanyOfficerRow, "id">>
      >;
      verification_checks: Table<
        VerificationCheckRow,
        Omit<VerificationCheckRow, "id"> & { id?: string },
        Partial<Omit<VerificationCheckRow, "id">>
      >;
    };
    Views: {
      operator_public_profiles: {
        Row: OperatorPublicProfileRow;
        Relationships: [];
      };
    };
    Functions: {
      log_event: {
        Args: { action: string; target: string; reason: string };
        Returns: number;
      };
    };
    Enums: {
      member_role: MemberRole;
      staff_role: StaffRole;
      verification_kind: VerificationKind;
      verification_status: VerificationStatus;
      company_source: CompanySource;
    };
    CompositeTypes: Record<string, never>;
  };
};
