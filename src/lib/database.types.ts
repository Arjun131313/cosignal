/**
 * Hand-written types for the database contract, checked against
 * supabase/migrations/20261217000001_stage1.sql and 20261218000001_stage2_deals.sql. Keep in step with the
 * migrations (owned by the database work). When a Supabase project
 * exists, regenerate with `supabase gen types typescript` and compare.
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type MemberRole = "investor" | "operator" | "builder";
export type StaffRole = "admin" | "reviewer" | "support";
export type VerificationKind = "identity" | "company" | "proof_of_funds";
export type VerificationStatus = "pending" | "passed" | "failed" | "expired";
export type CompanySource = "companies_house" | "fixture";
export type DealParty = "operator" | "investor";
export type DealStatus = "invited" | "active" | "withdrawn";
export type MilestoneEventKind = "confirm" | "dispute" | "delay" | "evidence" | "cancel" | "seen" | "more_evidence";
export type MilestoneStatus = "pending" | "one_party" | "both" | "evidence" | "delayed" | "disputed" | "cancelled";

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

export type RetentionKind = "loan_records" | "loan_records_negative" | "introductions" | "checks" | "reports" | "audit_log" | "notifications" | "invitations" | "pilot_list" | "contact_messages" | "past_loans" | "invitation_requests" | "help_questions" | "complaints" | "applications" | "emails" | "memberships";
export type RetentionPreviewRow = { kind: RetentionKind; keep_for: string | null; enabled: boolean; due: number | null };
export type ClosingSummaryRow = { loan_records: number; open_loans: number; unaccepted_records: number; introductions: number; listings: number; files: number };

/** Applications to discover new people (20261225000500). Read through my_applications() and the staff functions only. */
export type ApplicationStatus = "email_needed" | "onboarding_incomplete" | "not_started" | "submitted" | "under_review" | "evidence_requested" | "evidence_submitted" | "recommended" | "approved" | "expiring" | "expired" | "unsuccessful" | "restricted" | "appealed" | "withdrawn" | "suspended" | "closed";
export type CheckKind = "email" | "risk" | "phone" | "identity" | "residency" | "proof_of_funds" | "eligibility" | "business" | "authority" | "experience";
export type CheckMethod = "automatic" | "provider" | "video_call" | "phone_call" | "public_register" | "test";
export type CheckState = "needed" | "passed" | "not_passed" | "expired";
export type ApplicationCheck = { kind: CheckKind; automatic: boolean; state: CheckState; method: CheckMethod | null; scope: string | null; checked_at: string | null; expires_at: string | null };
export type ApplicationEvent = { id: number; side: "member" | "staff" | "system"; kind: string; body: string | null; at: string };
export type MemberApplicationRow = {
  role: "investor" | "operator";
  application_id: string | null;
  ref: string | null;
  status: ApplicationStatus;
  approved: boolean;
  gaps: string[];
  submitted_at: string | null;
  decided_at: string | null;
  reason: string | null;
  renewal_at: string | null;
  ends_at: string | null;
  checks: ApplicationCheck[];
  history: ApplicationEvent[];
};
export type MemberDetailsRow = { user_id: string; legal_name: string; phone: string; residence: string; address: string; lends_as: "individual" | "company"; company_number: string | null; created_at: string; updated_at: string };
export type ApplicationQueueRow = { id: string; ref: string; role: "investor" | "operator"; member_name: string | null; status: ApplicationStatus; priority: "normal" | "high"; assigned_to: string | null; assigned_name: string | null; submitted_at: string; renewal_at: string | null; checks_passed: number; checks_needed: number; sandbox: boolean };
export type ApplicationCase = {
  id: string;
  ref: string;
  role: "investor" | "operator";
  user_id: string;
  state: ApplicationStatus;
  status: ApplicationStatus;
  priority: "normal" | "high";
  assigned_to: string | null;
  assigned_name: string | null;
  submitted_at: string;
  renewal_at: string | null;
  decided_at: string | null;
  reason: string | null;
  recommended_by_me: boolean;
  decided_by_me: boolean;
  needs_second: boolean;
  sandbox: boolean;
  profile_name: string | null;
  email: string | null;
  joined_at: string;
  details: Omit<MemberDetailsRow, "user_id"> | null;
  declared_range: InvestorCapitalBand | null;
  category: InvestorCategory | null;
  business: Omit<OperatorBusinessRow, "user_id"> | null;
  companies: { name: string; number: string; status: string; insolvency: boolean; overdue: boolean; proven_at: string | null; director_match: boolean }[] | null;
  past_projects: number | null;
  loans: number | null;
  checks: ApplicationCheck[];
  history: (ApplicationEvent & { who: string | null; shown: boolean })[];
};
export type ApplicationDecision = "take" | "release" | "priority" | "note" | "ask" | "recommend" | "approve" | "refuse" | "restrict";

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
  /** null until the charges have been read once. */
  charges_read_at: string | null;
  watch_tried_at: string | null;
  /** Set by the database when a code posted to the registered office is entered. Server code never writes it. */
  proven_at: string | null;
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
  business_type: BusinessType | null;
  trading_name: string | null;
  trading_since: number | null;
  business_saved_at: string | null;
};

// ---- Stage 2 (supabase/migrations/20261218000001_stage2_deals.sql) ----

export type DealRow = {
  id: string;
  title: string;
  created_by: string;
  creator_side: DealParty;
  operator_id: string | null;
  investor_id: string | null;
  status: DealStatus;
  invite_code_hash: string | null;
  invite_expires_at: string | null;
  created_at: string;
  accepted_at: string | null;
};

export type DealTermsRow = {
  id: number;
  deal_id: string;
  party: DealParty;
  recorded_by: string;
  amount_pounds: number;
  rate_pct: number;
  term_months: number;
  start_on: string;
  reason: string | null;
  created_at: string;
};

export type DealMilestoneRow = { id: string; deal_id: string; pos: number; title: string };

export type MilestoneEventRow = {
  id: number;
  milestone_id: string;
  deal_id: string;
  actor_id: string;
  party: DealParty;
  kind: MilestoneEventKind;
  note: string | null;
  created_at: string;
};

export type DealMessageRow = { id: number; deal_id: string; sender_id: string; body: string; created_at: string };

export type MyDealRow = {
  id: string;
  title: string;
  status: DealStatus;
  my_side: DealParty;
  counterparty_id: string | null;
  counterparty_name: string | null;
  is_creator: boolean;
  invite_expires_at: string | null;
  created_at: string;
  accepted_at: string | null;
};

export type MilestoneStateRow = {
  id: string;
  deal_id: string;
  pos: number;
  title: string;
  status: MilestoneStatus;
  operator_position: "confirm" | "dispute" | null;
  investor_position: "confirm" | "dispute" | null;
};

// Stage 3a: track record, built only from loan records.
export type TrackRecordBasis = "both" | "self_reported";
export type TrackRecordOutcome = "repaid_on_time" | "repaid_late" | "repaid" | "overdue" | "outstanding";

export type MyTrackRecordRow = {
  deal_id: string;
  title: string;
  basis: TrackRecordBasis;
  amount_pounds: number;
  start_on: string;
  due_on: string;
  terms_match: boolean | null;
  outcome: TrackRecordOutcome;
  delay_reported: boolean;
  disputed: boolean;
  lender_ref: number | null;
  /** A step was disputed once and no longer is. */
  dispute_settled: boolean;
};

export type SharedTrackRecordRow = {
  operator_id: string;
  basis: TrackRecordBasis;
  amount_pounds: number;
  start_month: string;
  due_month: string;
  outcome: TrackRecordOutcome;
  delay_reported: boolean;
  disputed: boolean;
  dispute_settled: boolean;
  /** Totals for the whole record, repeated on every row. */
  repeat_lenders: number;
  repeat_lenders_confirmed: number;
  terms_differ: number;
};

export type RepaymentRow = {
  deal_id: string;
  title: string;
  my_side: DealParty;
  deal_status: "invited" | "active";
  amount_pounds: number;
  start_on: string;
  due_on: string;
  terms_match: boolean | null;
  outcome: TrackRecordOutcome;
  next_step_pos: number | null;
  next_step_title: string | null;
  next_step_status: MilestoneStatus | null;
  delay_reported: boolean;
  disputed: boolean;
  /** Both sides confirmed the money was paid over. Without it a repayment is an exception. */
  transfer_confirmed: boolean;
};

export type MonthlyReportRow = {
  deal_id: string;
  title: string;
  my_side: DealParty;
  step_pos: number;
  step_title: string;
  party: DealParty;
  kind: MilestoneEventKind;
  note: string | null;
  recorded_at: string;
};

export type TrackRecordShareRow = {
  id: string;
  operator_id: string;
  label: string;
  for_visitors: boolean;
  created_at: string;
  revoked_at: string | null;
};

type TermsArgs = { p_amount_pounds: number; p_rate_pct: number; p_term_months: number; p_start_on: string };

// Safeguards (20261218000009): flags are read by staff only, through integrity_queue.
export type IntegrityFlagKind = "lender_is_officer" | "shared_surname" | "fast_repayment";
export type IntegrityStatus = "clear" | "under_review" | "upheld";
export type IntegrityQueueRow = {
  flag_id: number;
  deal_id: string;
  deal_title: string;
  kind: IntegrityFlagKind;
  staff_note: string;
  flagged_at: string;
  outcome: "cleared" | "upheld" | null;
  reason: string | null;
  reviewed_at: string | null;
};

// ---- Private beta, part 1 (20261221000210): listings, notifications, switches ----

export type ListingStatus = "draft" | "in_review" | "changes_requested" | "published" | "closed";
export type ListingEventKind = "submitted" | "recalled" | "published" | "changes_requested" | "taken_down" | "closed" | "removed_by_staff";
export type ListingAction = "submit" | "recall" | "take_down" | "close";

/** What an operator types. Funding sought is worked out by the database. */
export type ListingFields = {
  title: string;
  summary: string;
  strategy: string | null;
  property_type: string | null;
  stage: string;
  town: string;
  region: string | null;
  purchase_price: number;
  works_budget: number;
  other_costs: number;
  finished_value: number;
  operator_contribution: number;
  existing_borrowing: number;
  smallest_loan: number;
  duration_months: number;
  security: string;
  exit_route: string;
  refinance_ltv: number;
};

export type ListingRow = ListingFields & {
  id: string;
  operator_id: string | null;
  status: ListingStatus;
  funding_sought: number;
  created_at: string;
  updated_at: string;
  published_at: string | null;
  first_published_at: string | null;
};

export type ListingEventRow = { id: number; listing_id: string; kind: ListingEventKind; reason: string | null; as_sent: Json | null; created_at: string };

export type LiveListingRow = ListingFields & {
  id: string;
  operator_id: string;
  operator_name: string;
  company_name: string | null;
  funding_sought: number;
  published_at: string;
};

export type FoundListingRow = LiveListingRow & {
  first_published_at: string;
  fit: "exact" | "partial" | "missed" | "none";
  met: string[];
  unmet: string[];
  operator_projects: number;
  saved_id: string | null;
  total: number;
};
export type FoundOperatorRow = {
  id: string;
  full_name: string | null;
  location: string | null;
  company_name: string | null;
  regions: string[];
  strategies: string[];
  open_projects: number;
  past_projects: number;
  saved_id: string | null;
  total: number;
};
/** Counts from the loan record. Problems count from every loan recorded, on-time repayments only from loans both sides confirmed. */
export type OperatorRecordRow = {
  id: string;
  loans: number;
  confirmed: number;
  on_time: number;
  late: number;
  overdue: number;
  disputed: number;
  delays: number;
  past_loans: number;
  past_not_repaid: number;
  past_late: number;
  /** What the operator said about these is held back until the lender answers. */
  past_waiting: number;
  /** Disputed once, and settled since. */
  settled: number;
  reviews: number;
  rating: number | null;
};
export type SavedItemRow = { id: string; user_id: string; listing_id: string | null; operator_id: string | null; note: string; created_at: string };
export type ShortlistRow = { id: string; user_id: string; name: string; created_at: string };
export type ShortlistItemRow = { shortlist_id: string; saved_id: string; added_at: string };
export type SavedSearchRow = { id: string; user_id: string; name: string; filters: Json; alert: boolean; created_at: string };

export type ListingQueueRow = {
  listing: ListingRow;
  operator_name: string;
  company_name: string | null;
  company_number: string | null;
  company_status: string | null;
  has_insolvency_history: boolean | null;
  accounts_overdue: boolean | null;
  director_match: boolean;
  sandbox: boolean;
  business_type: BusinessType | null;
  trading_name: string | null;
  business_address: string | null;
  trading_since: number | null;
  companies_checked: string | null;
};

export type ReportTarget = "listing" | "introduction" | "message" | "review" | "update" | "past_project" | "loan_message" | "extension" | "operator";
export type ContentReportRow = {
  id: string;
  reporter_id: string | null;
  target_type: ReportTarget;
  target_id: string;
  reason: string;
  quoted: string | null;
  status: "open" | "removed" | "no_action";
  staff_note: string | null;
  created_at: string;
  decided_at: string | null;
};
export type BetaInviteRow = {
  id: string;
  label: string;
  side: MemberRole;
  created_at: string;
  expires_at: string;
  used_at: string | null;
  used_by: string | null;
  revoked_at: string | null;
  /** The operator whose loan invitation opened this account; null for invitations made by staff. */
  invited_by: string | null;
  from_loan: boolean;
  /** Only this address can use it. Wiped once used, withdrawn or replaced. */
  email: string | null;
  replaced_by: string | null;
};
/** A loan waiting for the lender who opened their account with its code (20261223000100). */
/** A name one side used before, since the loan record was started. */
export type NameChangeRow = { party: DealParty; old_name: string; new_name: string; changed_at: string };
export type LoanInviteRow = { deal_id: string; title: string; from_name: string; expires_at: string };
// ---- Properties (20261223000400): private to the operator ----
export type PropertyRow = { id: string; operator_id: string; name: string; town: string; created_at: string };
export type PropertyLoanRow = { deal_id: string; property_id: string; added_at: string };
export type PropertyUpdateRow = { id: string; property_id: string; percent_done: number; delay_months: number; budget_pounds: number | null; spent_pounds: number | null; created_at: string };
export type PropertyUpdateLoanRow = { deal_update_id: string; property_update_id: string };
export type PropertyPhotoRow = { id: string; property_update_id: string; caption: string; storage_path: string | null; size_bytes: number; created_at: string; ready_at: string | null; removed_at: string | null };
export type DealUpdateExtrasRow = { deal_update_id: string; budget_pounds: number | null; spent_pounds: number | null; photos: { id: string; caption: string; removed_at: string | null }[] };
// ---- Repayment plan and more time (20261223000410): both sides read, written through functions only ----
export type RepaymentRoute = "sale" | "refinance" | "own_funds";
export type RepaymentStep = "agent_instructed" | "offer_accepted" | "solicitor_instructed" | "contracts_exchanged" | "completion_booked" | "application_sent" | "valuation_booked" | "valuation_done" | "offer_received" | "date_proposed";
export type RepaymentPlanEventRow = { id: number; deal_id: string; kind: "route" | "done" | "undone"; value: string; created_at: string };
export type LoanExtensionRow = { id: string; deal_id: string; was_due_on: string; new_due_on: string; reason: string; removed_at: string | null; asked_at: string; answer: "accepted" | "refused" | "withdrawn" | null; answered_at: string | null };
// ---- An investor's own notes (20261223000420): only they can read them ----
export type LenderLoanNameRow = { deal_id: string; lender_id: string; operator_name: string };
export type LenderReceiptRow = { id: string; deal_id: string; lender_id: string; received_on: string; capital_pence: number; interest_pence: number; created_at: string };
export type LoanLabelRow = { deal_id: string; project: string | null; region: string | null; strategy: string | null; mine: boolean };
// ---- What secures a loan, and the operator's company record (20261223000430) ----
export type SecurityKind = "first_charge" | "second_charge" | "debenture" | "personal_guarantee" | "other" | "none";
export type LoanSecurityRow = { id: number; deal_id: string; party: DealParty; kinds: SecurityKind[]; charge_on: string | null; created_at: string };
export type CompanyChargeRow = { id: string; company_id: string; charge_ref: string; status: string; created_on: string | null; delivered_on: string | null; satisfied_on: string | null; persons_entitled: string[] };
export type CompanyChangeKind = "charge_added" | "charge_satisfied" | "insolvency" | "director_appointed" | "director_resigned" | "accounts_overdue" | "accounts_up_to_date" | "status_changed" | "linked" | "unlinked";
export type CompanyChange = { kind: CompanyChangeKind; detail: string | null; happened_on: string | null };
export type CompanyChangeRow = CompanyChange & { id: number; operator_id: string; company_number: string; source: CompanySource; noticed_at: string };
export type LoanCompanyRecord = {
  company_name: string;
  company_number: string;
  status: string;
  source: CompanySource;
  checked_at: string;
  insolvency: boolean;
  accounts_overdue: boolean;
  charges_read: boolean;
  watching: boolean;
  charge_on: string | null;
  date_changed: boolean;
  found_created_on: string | null;
  found_delivered_on: string | null;
  found_status: string | null;
  lender_named: boolean | null;
  other_outstanding: number;
};
// ---- Past loans (20261223000110) ----
export type PastLoanOutcome = "repaid" | "not_repaid" | "not_recognised";
export type PastLoanState = "self_reported" | "both" | "differ" | "review" | "reviewed";
export type PastLoanResult = "repaid_by_due" | "repaid_late" | "not_repaid";
/** The other side's answer and the result are null for a lender who has not answered yet. */
export type MyPastLoanRow = {
  group_id: string;
  my_side: DealParty;
  label: string | null;
  other_name: string | null;
  joined: boolean;
  answered_any: boolean;
  code_expires_at: string | null;
  added_at: string;
  loan_id: string;
  title: string;
  amount_pounds: number;
  start_on: string;
  due_on: string;
  my_outcome: PastLoanOutcome | null;
  my_repaid_on: string | null;
  their_outcome: PastLoanOutcome | null;
  their_repaid_on: string | null;
  state: PastLoanState;
  result: PastLoanResult | null;
  changes: number;
};
export type SharedPastLoanRow = { operator_id: string; amount_pounds: number; start_month: string; due_month: string; state: PastLoanState; result: PastLoanResult | null };
export type PastLoanLinkRow = {
  flag_id: number;
  kind: "lender_is_officer" | "shared_surname";
  operator_name: string;
  investor_name: string;
  loans: number;
  flagged_at: string;
  outcome: "cleared" | "upheld" | null;
  reason: string | null;
  decided_at: string | null;
};
// ---- Private beta, part 3 (20261221000230): introductions and document rooms ----
export type IntroductionStatus = "requested" | "accepted" | "declined" | "withdrawn" | "ended";
export type IntroductionAction = "accept" | "decline" | "withdraw" | "end";
export type ChecklistAnswer = "done" | "skipped" | "more_wanted";
export type ChecklistItem = "documents" | "visit" | "legal" | "financial" | "risk";
/** Names are null until the function decides this side may see them. */
export type MyIntroductionRow = {
  id: string;
  listing_id: string;
  listing_title: string;
  listing_live: boolean;
  side: DealParty;
  started_by: DealParty;
  status: IntroductionStatus;
  investor_ref: string;
  other_name: string | null;
  other_company: string | null;
  other_id: string | null;
  created_at: string;
  accepted_at: string | null;
  closed_at: string | null;
  // ---- 20261225000530 ----
  stage: IntroductionStage;
  i_agreed: boolean;
  they_agreed: boolean;
  shared: SharedDetails | null;
  question_open: boolean;
  unread: number;
  they_read_up_to: number;
  pinned: boolean;
  archived: boolean;
  muted: boolean;
  last_at: string;
  next_meeting_at: string | null;
  contact_id: string | null;
};
export type IntroductionStage = "new" | "discussion" | "diligence" | "paused";
export type SharedDetails = { strategies?: string[]; property_types?: string[]; regions?: string[]; security?: string[]; months?: [number, number] };
export type IntroductionMessageRow = {
  id: number;
  introduction_id: string;
  sender: DealParty;
  body: string;
  created_at: string;
  removed_at: string | null;
  kind: "message" | "question" | "answer" | "file_question" | "file_request";
  reply_to: number | null;
  file_id: string | null;
  wanted: string | null;
  settled_as: "answered" | "closed" | "supplied" | "not_available" | null;
  settled_at: string | null;
};
export type IntroductionEventKind = IntroductionStatus | IntroductionStage | "agreed" | "not_agreed";
export type IntroductionEventRow = { id: number; introduction_id: string; side: DealParty | "staff"; kind: IntroductionEventKind; created_at: string };
export type MeetingRow = { id: string; introduction_id: string; proposed_by: DealParty; kind: "call" | "video" | "meeting" | "viewing"; starts_at: string; minutes: number; place: string; note: string; status: "proposed" | "accepted" | "declined" | "cancelled"; created_at: string; answered_at: string | null };
export type ContactStage = "new" | "contacted" | "meeting" | "diligence" | "discussion" | "existing" | "previous" | "later" | "closed";
export type ContactRow = {
  id: string;
  label: string;
  named: boolean;
  stage: ContactStage;
  follow_up_on: string | null;
  tags: string[];
  introductions: number;
  open_introductions: number;
  loan_ids: string[];
  developments: string[];
  open_tasks: number;
  next_task_on: string | null;
  last_contact_at: string | null;
  created_at: string;
};
export type ContactNoteRow = { id: string; contact_id: string; kind: "note" | "task" | "meeting"; body: string; due_on: string | null; done_at: string | null; created_at: string };
export type InvestorPreferencesFields = {
  findable: boolean;
  strategies: string[];
  regions: string[];
  months_min: number;
  months_max: number;
  property_types: string[];
  security: string[];
  amount_min: number | null;
  amount_max: number | null;
  borrowing_max: number | null;
  projects_min: number | null;
  funds_from: string | null;
  strength: Partial<Record<"regions" | "strategies" | "property_types" | "security" | "months" | "amount" | "borrowing" | "projects", "must" | "prefer" | "flexible">>;
};
export type InvestorPreferencesRow = InvestorPreferencesFields & { user_id: string; ref: string; created_at: string; updated_at: string };
export type FindableInvestorRow = { ref: string; strategies: string[]; regions: string[]; months_min: number; months_max: number; identity_checked_at: string | null };
export type ListingFileRow = {
  id: string;
  listing_id: string;
  kind: string;
  file_name: string;
  storage_path: string;
  size_bytes: number;
  created_at: string;
  ready_at: string | null;
  removed_at: string | null;
  purged_at: string | null;
  made_by: string;
  dated_on: string | null;
  expires_on: string | null;
  replaces: string | null;
  on_request: boolean;
};
export type FileReviewState = "reviewed" | "source_matched" | "contents_reviewed";
export type RoomFileRow = {
  id: string;
  kind: string;
  file_name: string;
  size_bytes: number;
  added_at: string;
  last_opened_at: string | null;
  times_opened: number;
  made_by: string;
  dated_on: string | null;
  expires_on: string | null;
  replaced: boolean;
  open_to_investor: boolean;
  question_open: boolean;
  /** The investor's own, and null for the operator. */
  my_state: FileReviewState | null;
  my_note: string | null;
};
// ---- Private beta, part 4 (20261221000240): progress updates and reviews ----
/** Either an update (with figures) or a correction under one (corrects is set, figures are null). */
export type DealUpdateRow = { id: string; deal_id: string; corrects: string | null; percent_done: number | null; delay_months: number | null; body: string; created_at: string; removed_at: string | null };
export type DealReviewRow = {
  id: string;
  deal_id: string;
  written_by: DealParty;
  rating: number;
  body: string;
  created_at: string;
  removed_at: string | null;
  reply: string | null;
  replied_at: string | null;
  reply_removed_at: string | null;
  /** Null for reviews written before there were separate points. */
  scores: Record<string, number> | null;
  written_after_opening: boolean;
};
/** Administrators only. Members are never named. */
export type StaffActivityRow = { id: number; happened_at: string; actor_id: string | null; staff_name: string | null; by_staff: boolean; action: string; target: string | null; reason: string | null };
export type OperatorReviewRow = { id: string; rating: number; body: string; written_at: string; wording_removed: boolean; reply: string | null; reply_removed: boolean; scores: Record<string, number> | null; written_after_opening: boolean };
export type SiteProblemKind = "page" | "action" | "link" | "job";
export type SiteProblemRow = { day: string; route: string; reference: string; kind: SiteProblemKind; times: number; first_at: string; last_at: string };
export type JobRunRow = { job: string; last_worked_at: string | null; last_failed_at: string | null };
export type LetterStatus = "asked" | "posted" | "proven" | "refused";
export type MyCompanyLetterRow = { id: string; company_id: string; status: LetterStatus; address: RegisteredAddress; asked_at: string; posted_at: string | null; proven_at: string | null; reason: string | null; expired: boolean; tries_left: number };
export type CompanyLetterQueueRow = {
  id: string;
  status: "asked" | "posted";
  member_id: string;
  member_name: string | null;
  company_name: string;
  company_number: string;
  company_source: CompanySource;
  address: RegisteredAddress;
  director_match: boolean;
  asked_at: string;
  posted_at: string | null;
  expired: boolean;
  out_of_tries: boolean;
};
export type OperatorCompanyFactRow = { company_number: string; company_name: string | null; linked: boolean; proven_at: string | null; director_match: boolean; had_insolvency: boolean; unlinked_at: string | null };

export type HelpKind = "loan" | "account" | "complaint" | "security" | "correction" | "membership";
/** One question or complaint to staff. Members read their own; answered_by is not readable. */
export type HelpRequestRow = { id: string; ref: string; user_id: string | null; kind: HelpKind; deal_id: string | null; body: string; created_at: string; answer: string | null; answered_at: string | null };
export type HelpQueueRow = Pick<HelpRequestRow, "id" | "ref" | "kind" | "body" | "created_at" | "deal_id" | "answer" | "answered_at"> & { member_id: string | null; member_name: string | null; deal_title: string | null; priority: "normal" | "high"; assigned_to: string | null };
/** One place a member is signed in, or was in the last 90 days. */
export type SignInRow = { id: string; device: string; signed_in_at: string; last_used_at: string | null; open: boolean; this_one: boolean };
export type PlanKey = "founding" | "standard" | "professional" | "business";
export type MembershipState = "started" | "trial" | "active" | "payment_failed" | "ended";
/** What is open to an operator, and their latest membership. Everything from `ref` on is null when they have never had one. */
export type MyMembershipRow = {
  billing_open: boolean;
  approved: boolean;
  founding_open: boolean;
  ref: string | null;
  plan: PlanKey | null;
  monthly_pence: number | null;
  state: MembershipState | null;
  trial_ends_at: string | null;
  paid_until: string | null;
  cancel_on: string | null;
  next_plan: Exclude<PlanKey, "founding"> | null;
  ended_at: string | null;
  covered: boolean;
};
export type InvoiceRow = { number: string; issued_at: string; net_pence: number; vat_pence: number; status: "to_pay" | "paid" | "failed" | "refunded"; settled_at: string | null };
export type MembershipListRow = {
  user_id: string;
  member_name: string | null;
  ref: string;
  plan: PlanKey;
  monthly_pence: number;
  state: MembershipState;
  started_at: string;
  trial_ends_at: string | null;
  paid_until: string | null;
  cancel_on: string | null;
  ended_at: string | null;
  tell_provider: boolean;
};
export type StaffNumberRow = { name: string; side: string; amount: number | null; hidden: boolean };
export type FoundMemberRow = { id: string; full_name: string | null; email: string; roles: MemberRole[]; suspended: boolean; closed: boolean };
export type StaffMember = {
  id: string;
  name: string | null;
  email: string;
  country: string | null;
  town: string | null;
  joined_at: string;
  closed: boolean;
  two_step: boolean;
  roles: MemberRole[];
  companies: { name: string; number: string; status: string | null; proven_at: string | null }[];
  old_companies: { name: string | null; number: string; unlinked_at: string }[];
  suspensions: { reason: string; suspended_at: string; lifted_at: string | null; lift_reason: string | null }[];
  loans: { id: string; title: string; side: DealParty }[];
};
export type DisputedLoanRow = { deal_id: string; title: string; operator_name: string | null; investor_name: string | null; steps: number; last_disputed_at: string; help_open: boolean };
export type StaffLoan = {
  title: string;
  accepted_at: string;
  under_review: boolean;
  operator: { id: string; name: string | null };
  investor: { id: string; name: string | null };
  terms: Pick<DealTermsRow, "party" | "amount_pounds" | "rate_pct" | "term_months" | "start_on" | "created_at">[];
  milestones: { id: string; pos: number; title: string; status: MilestoneStatus }[];
  events: Pick<MilestoneEventRow, "id" | "milestone_id" | "party" | "kind" | "note" | "created_at">[];
  updates: Pick<DealUpdateRow, "percent_done" | "delay_months" | "body" | "created_at">[];
};
export type NotificationRow = { user_id: string; kind: string; target_id: string | null; created_at: string; read_at: string | null };
export type FeatureAccessRow = { listings: boolean; introductions: boolean; sandbox: boolean };

// ---- Fuller sign-up details and the contact form (20261222000260) ----
export type BusinessType = "limited_company" | "partnership" | "sole_trader";
export type OperatorBusinessRow = { user_id: string; business_type: BusinessType; trading_name: string; address: string; trading_since: number | null; created_at: string; updated_at: string };
export type PastProjectEnding = "sold" | "refinanced" | "kept" | "none";
export type PastProjectProblem = "late" | "over_budget" | "loss" | "lenders_late" | "lenders_short" | "stopped";
export type PastProjectFields = {
  title: string;
  strategy: string;
  property_type: string;
  town: string;
  region: string;
  started_on: string;
  ended_on: string;
  purchase_price: number;
  works_cost: number;
  other_costs: number;
  ending: PastProjectEnding;
  end_value: number | null;
  problems: PastProjectProblem[];
  story: string;
};
export type PastProjectRow = PastProjectFields & { id: string; operator_id: string; status: "draft" | "added"; created_at: string; added_at: string | null; wording_removed_at: string | null };
export type PastProjectEventRow = { id: number; project_id: string; kind: "added" | "corrected" | "removed_by_staff"; as_was: Json | null; created_at: string };
export type ShowcaseKind = "portrait" | "logo" | "cover" | "listing";
export type OperatorPictureRow = { id: string; operator_id: string; kind: ShowcaseKind; listing_id: string | null; caption: string; storage_path: string; size_bytes: number; created_at: string; ready_at: string | null };
export type OperatorAddressRow = { address: string; operator_id: string; current: boolean; created_at: string };
/** A picture this reader may see. */
export type ShownPicture = Pick<OperatorPictureRow, "id" | "operator_id" | "kind" | "listing_id" | "caption">;
export type PastProjectPictureRow = { id: string; project_id: string; caption: string; storage_path: string; size_bytes: number; created_at: string; ready_at: string | null };
/** What a reader of the operator profile gets. Only projects the operator has added. */
export type OperatorPastProjectRow = PastProjectFields & { id: string; wording_removed: boolean; added_at: string; corrected_at: string | null; pictures: { id: string; caption: string }[] };
export type InvestorExperience = "none" | "some" | "regular";
export type InvestorCategory = "hnw" | "sophisticated" | "restricted" | "unsure";
export type InvestorCapitalBand = "10-50" | "50-100" | "100-250" | "250+";
export type InvestorProfileRow = { user_id: string; experience: InvestorExperience; category: InvestorCategory; capital_band: InvestorCapitalBand; risks_read_at: string; created_at: string; updated_at: string };
/** Built by monthly_facts() in the database. */
export type MonthlyFacts = {
  as_of: string;
  due_on: string | null;
  first_due_on: string | null;
  repaid: boolean;
  /** Missing on updates sent before 20261225000540. */
  transfer_confirmed?: boolean;
  repaid_on: string | null;
  disputed: string[];
  delayed: string[];
  /** The longest delay in months the operator has ever reported on this loan. */
  worst_delay: number;
  steps: { title: string; side: DealParty; entry: MilestoneEventKind; at: string }[];
  updates: number;
  extensions: { new_due_on: string; asked_at: string; answer: "accepted" | "refused" | "withdrawn" | null }[];
};
export type MonthlyUpdateRow = { deal_update_id: string; deal_id: string; month: string; facts: MonthlyFacts };
export type MonthlyDraftRow = { deal_id: string; title: string; month: string; facts: MonthlyFacts; last_percent: number | null; sent_at: string | null; sent_percent: number | null; sent_delay: number | null; sent_body: string | null; corrections: string[] };
export type InvitationRequestRow = { id: string; email: string; side: "investor" | "operator"; about: string; created_at: string; invited_at: string | null; reference: string; name: string; confirmed_at: string | null; times_asked: number; assigned_to: string | null; staff_note: string; invite_id: string | null };
export type EmailChoicesRow = { user_id: string; how_often: "immediate" | "daily" | "weekly" | "never"; introductions: boolean; messages: boolean; loans: boolean; discovery: boolean; updated_at: string };
export type InvitationState = { state: "ready" | "used" | "replaced" | "withdrawn" | "expired" | "wrong_email" | "unknown"; for?: "membership" | "loan" | "past-loans"; side?: MemberRole; expires_at?: string; email_hint?: string | null };
export type ContactMessageRow = { id: string; member_id: string | null; email: string; topic: string; body: string; status: "open" | "answered"; staff_note: string | null; created_at: string; answered_at: string | null; reference: string; assigned_to: string | null };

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
        Omit<CompanyRow, "id" | "charges_read_at" | "watch_tried_at" | "proven_at"> & { id?: string },
        Partial<Omit<CompanyRow, "id" | "proven_at">>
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
      // Stage 2: members only read these; writes go through the functions below.
      deals: Table<DealRow, never, never>;
      deal_terms: Table<DealTermsRow, never, never>;
      deal_milestones: Table<DealMilestoneRow, never, never>;
      milestone_events: Table<MilestoneEventRow, never, never>;
      // Members may insert their own messages (deal_id, sender_id, body only). Never update or delete.
      deal_messages: Table<DealMessageRow, Pick<DealMessageRow, "deal_id" | "sender_id" | "body">, never>;
      // Stage 3a: read-only for the operator who owns them (token hash is never readable).
      track_record_shares: Table<TrackRecordShareRow, never, never>;
      // Private beta: operators write their own drafts; every status change goes through a function.
      listings: Table<ListingRow, Partial<ListingFields>, Partial<ListingFields>>;
      listing_events: Table<ListingEventRow, never, never>;
      beta_invites: Table<BetaInviteRow, never, never>;
      content_reports: Table<ContentReportRow, never, never>;
      notifications: Table<NotificationRow, never, never>;
      investor_preferences: Table<InvestorPreferencesRow, Partial<InvestorPreferencesFields>, Partial<InvestorPreferencesFields>>;
      saved_items: Table<SavedItemRow, never, never>;
      shortlists: Table<ShortlistRow, never, { name: string }>;
      shortlist_items: Table<ShortlistItemRow, { shortlist_id: string; saved_id: string }, never>;
      saved_searches: Table<SavedSearchRow, never, { name?: string; alert?: boolean }>;
      recent_views: Table<{ user_id: string; listing_id: string; viewed_at: string }, never, never>;
      introduction_messages: Table<IntroductionMessageRow, never, never>;
      introduction_checklist: Table<{ introduction_id: string; item: ChecklistItem; answer: ChecklistAnswer; done_at: string }, { introduction_id: string; item: ChecklistItem; answer?: ChecklistAnswer }, { answer?: ChecklistAnswer; done_at?: string }>;
      introduction_events: Table<IntroductionEventRow, never, never>;
      introduction_meetings: Table<MeetingRow, never, never>;
      member_blocks: Table<{ id: string; label: string; created_at: string }, never, never>;
      operator_contact_notes: Table<ContactNoteRow, never, never>;
      listing_files: Table<ListingFileRow, never, never>;
      deal_updates: Table<DealUpdateRow, never, never>;
      deal_reviews: Table<DealReviewRow, never, never>;
      help_requests: Table<HelpRequestRow, never, never>;
      site_problems: Table<SiteProblemRow, never, never>;
      job_runs: Table<JobRunRow, never, never>;
      // Written through functions only.
      operator_businesses: Table<OperatorBusinessRow, never, never>;
      past_projects: Table<PastProjectRow, never, never>;
      past_project_events: Table<PastProjectEventRow, never, never>;
      operator_pictures: Table<OperatorPictureRow, never, never>;
      operator_addresses: Table<OperatorAddressRow, never, never>;
      past_project_pictures: Table<PastProjectPictureRow, never, never>;
      properties: Table<PropertyRow, never, never>;
      property_loans: Table<PropertyLoanRow, never, never>;
      property_updates: Table<PropertyUpdateRow, never, never>;
      property_update_loans: Table<PropertyUpdateLoanRow, never, never>;
      repayment_plan_events: Table<RepaymentPlanEventRow, never, never>;
      lender_loan_names: Table<LenderLoanNameRow, never, never>;
      lender_receipts: Table<LenderReceiptRow, never, never>;
      loan_extensions: Table<LoanExtensionRow, never, never>;
      loan_security: Table<LoanSecurityRow, never, never>;
      company_charges: Table<CompanyChargeRow, never, never>;
      company_changes: Table<CompanyChangeRow, never, never>;
      property_photos: Table<PropertyPhotoRow, never, never>;
      investor_profiles: Table<InvestorProfileRow, never, never>;
      member_details: Table<MemberDetailsRow, never, never>;
      contact_messages: Table<ContactMessageRow, never, never>;
      monthly_updates: Table<MonthlyUpdateRow, never, never>;
      invitation_requests: Table<InvitationRequestRow, never, never>;
      email_choices: Table<EmailChoicesRow, never, never>;
    };
    Views: {
      operator_public_profiles: {
        Row: OperatorPublicProfileRow;
        Relationships: [];
      };
      my_deals: {
        Row: MyDealRow;
        Relationships: [];
      };
    };
    Functions: {
      // discovery_waitlist itself is not readable through the API, so it has no Tables entry.
      join_discovery_waitlist: { Args: { p_email: string; p_side: "operator" | "lender"; p_consent: boolean; p_consent_version: string }; Returns: undefined };
      pilot_list_open: { Args: Record<string, never>; Returns: boolean };
      pilot_list_totals: { Args: Record<string, never>; Returns: { side: "operator" | "lender"; total: number; last_week: number; unconfirmed: number }[] };
      export_pilot_list: { Args: Record<string, never>; Returns: { email: string; side: "operator" | "lender"; agreed_at: string; wording: string }[] };
      remove_from_pilot_list: { Args: { p_email: string }; Returns: boolean };
      log_event: {
        Args: { action: string; target: string; reason: string };
        Returns: number;
      };
      create_deal: {
        Args: { p_title: string; p_side: DealParty } & TermsArgs;
        Returns: { deal_id: string; invite_code: string }[];
      };
      opened_by_loan_invite: { Args: Record<string, never>; Returns: boolean };
      add_past_loans: {
        Args: { p_label: string; p_loans: { title: string; amount: number; start_on: string; due_on: string; outcome: "repaid" | "not_repaid"; repaid_on: string | null }[] };
        Returns: { group_id: string; invite_code: string }[];
      };
      renew_past_loans_code: { Args: { p_group_id: string }; Returns: string };
      remove_past_loans: { Args: { p_group_id: string }; Returns: undefined };
      open_past_loans: { Args: { p_code: string }; Returns: string };
      answer_past_loan: { Args: { p_loan_id: string; p_outcome: PastLoanOutcome; p_repaid_on: string | null }; Returns: undefined };
      my_past_loans: { Args: Record<string, never>; Returns: MyPastLoanRow[] };
      past_loans_for_share: { Args: { p_token: string }; Returns: SharedPastLoanRow[] };
      save_property: { Args: { p_id: string | null; p_name: string; p_town: string }; Returns: string };
      delete_property: { Args: { p_property_id: string }; Returns: undefined };
      set_loan_property: { Args: { p_deal_id: string; p_property_id: string | null }; Returns: undefined };
      post_property_update: { Args: { p_property_id: string; p_percent: number; p_delay_months: number; p_body: string; p_budget: number | null; p_spent: number | null }; Returns: string };
      correct_property_update: { Args: { p_update_id: string; p_body: string }; Returns: undefined };
      add_property_photo: { Args: { p_update_id: string; p_caption: string; p_size: number }; Returns: { picture_id: string; storage_path: string }[] };
      remove_property_photo: { Args: { p_picture_id: string }; Returns: string };
      property_photo_checked: { Args: { p_picture_id: string; p_size: number }; Returns: undefined };
      open_property_photo: { Args: { p_picture_id: string }; Returns: string | null };
      deal_update_extras: { Args: { p_deal_id: string }; Returns: DealUpdateExtrasRow[] };
      reported_update_photos: { Args: Record<string, never>; Returns: { update_id: string; photo_id: string; caption: string }[] };
      past_loan_links: { Args: Record<string, never>; Returns: PastLoanLinkRow[] };
      decide_past_loan_link: { Args: { p_flag_id: number; p_outcome: "cleared" | "upheld"; p_reason: string }; Returns: undefined };
      my_loan_invites: { Args: Record<string, never>; Returns: LoanInviteRow[] };
      accept_my_loan_invite: { Args: { p_deal_id: string } & TermsArgs; Returns: string };
      decline_my_loan_invite: { Args: { p_deal_id: string }; Returns: undefined };
      accept_deal_invite: { Args: { p_code: string } & TermsArgs; Returns: string };
      renew_deal_invite: { Args: { p_deal_id: string }; Returns: string };
      deal_name_changes: { Args: { p_deal_id: string }; Returns: NameChangeRow[] };
      withdraw_deal_invite: { Args: { p_deal_id: string }; Returns: undefined };
      record_deal_terms: { Args: { p_deal_id: string; p_reason?: string | null } & TermsArgs; Returns: undefined };
      record_milestone_event: {
        Args: { p_milestone_id: string; p_kind: MilestoneEventKind; p_note?: string | null };
        Returns: number;
      };
      deal_milestone_states: { Args: { p_deal_id: string }; Returns: MilestoneStateRow[] };
      my_milestone_states: { Args: Record<string, never>; Returns: MilestoneStateRow[] };
      my_track_record: { Args: Record<string, never>; Returns: MyTrackRecordRow[] };
      track_record_for_share: { Args: { p_token: string }; Returns: SharedTrackRecordRow[] };
      visitor_links_open: { Args: Record<string, never>; Returns: boolean };
      /** For visitors with no account only. null while switched off, or if the link is not one of these. */
      visitor_track_record: { Args: { p_token: string }; Returns: Json };
      create_track_record_share: { Args: { p_label: string; p_for_visitors?: boolean }; Returns: { share_id: string; token: string }[] };
      revoke_track_record_share: { Args: { p_share_id: string }; Returns: undefined };
      my_repayments: { Args: Record<string, never>; Returns: RepaymentRow[] };
      my_monthly_report: { Args: { p_month: string }; Returns: MonthlyReportRow[] };
      deal_integrity_status: { Args: { p_deal_id: string }; Returns: IntegrityStatus };
      review_integrity_flag: { Args: { p_flag_id: number; p_outcome: "cleared" | "upheld"; p_reason: string }; Returns: number };
      integrity_queue: { Args: Record<string, never>; Returns: IntegrityQueueRow[] };
      my_feature_access: { Args: Record<string, never>; Returns: FeatureAccessRow[] };
      change_listing: { Args: { p_listing_id: string; p_action: ListingAction }; Returns: undefined };
      review_listing: { Args: { p_listing_id: string; p_outcome: "published" | "changes_requested"; p_reason: string }; Returns: undefined };
      listing_review_queue: { Args: Record<string, never>; Returns: ListingQueueRow[] };
      record_site_problem: { Args: { p_route: string; p_reference: string; p_kind: SiteProblemKind }; Returns: undefined };
      record_job_run: { Args: { p_job: string; p_worked: boolean }; Returns: undefined };
      ask_company_letter: { Args: { p_company_id: string }; Returns: undefined };
      my_company_letters: { Args: Record<string, never>; Returns: MyCompanyLetterRow[] };
      use_company_code: { Args: { p_letter_id: string; p_code: string }; Returns: "ok" | "wrong" | "too_many" | "expired" };
      company_letter_queue: { Args: Record<string, never>; Returns: CompanyLetterQueueRow[] };
      write_company_letter: { Args: { p_letter_id: string }; Returns: string };
      refuse_company_letter: { Args: { p_letter_id: string; p_reason: string }; Returns: undefined };
      operator_company_facts: { Args: { p_operator_id: string }; Returns: OperatorCompanyFactRow[] };
      staff_unlink_company: { Args: { p_user: string; p_number: string; p_reason: string }; Returns: undefined };
      can_sign_up: { Args: { p_code: string }; Returns: boolean };
      create_beta_invite: { Args: { p_label: string; p_side: MemberRole; p_email?: string | null }; Returns: string };
      reissue_beta_invite: { Args: { p_invite_id: string }; Returns: string };
      invitation_state: { Args: { p_code: string; p_email?: string | null }; Returns: InvitationState };
      accept_invitation: { Args: { p_code: string }; Returns: MemberRole };
      staff_names: { Args: Record<string, never>; Returns: { user_id: string; full_name: string }[] };
      update_invitation_request: { Args: { p_request_id: string; p_assigned_to: string | null; p_note: string }; Returns: undefined };
      my_early_access: { Args: { p_code: string }; Returns: { reference: string; side: "investor" | "operator"; applied_at: string; state: "unconfirmed" | "waiting" | "invited" } | null };
      confirm_early_access: { Args: { p_code: string }; Returns: boolean };
      withdraw_early_access: { Args: { p_code: string }; Returns: boolean };
      leave_list: { Args: { p_code: string }; Returns: boolean };
      assign_contact_message: { Args: { p_message_id: string; p_assigned_to: string | null }; Returns: undefined };
      save_email_choices: { Args: { p_how_often: string; p_introductions: boolean; p_messages: boolean; p_loans: boolean; p_discovery: boolean }; Returns: undefined };
      emails_on: { Args: Record<string, never>; Returns: boolean };
      email_health: { Args: Record<string, never>; Returns: { waiting: number; sent_today: number; failed_this_week: number; oldest_waiting: string | null; last_problem: string | null }[] };
      // Server code only (service role).
      take_emails: { Args: { p_limit?: number }; Returns: { id: string; kind: string; to_email: string | null; first_name: string; details: Record<string, string | number> }[] };
      finish_email: { Args: { p_id: string; p_sent: boolean; p_problem?: string | null; p_give_up?: boolean }; Returns: undefined };
      hold_email: { Args: { p_id: string; p_problem: string }; Returns: undefined };
      queue_summaries: { Args: Record<string, never>; Returns: number };
      drop_unconfirmed: { Args: Record<string, never>; Returns: number };
      revoke_beta_invite: { Args: { p_invite_id: string }; Returns: undefined };
      report_listing: { Args: { p_listing_id: string; p_reason: string }; Returns: undefined };
      decide_report: { Args: { p_report_id: string; p_outcome: "removed" | "no_action"; p_note: string }; Returns: undefined };
      live_listings: { Args: Record<string, never>; Returns: LiveListingRow[] };
      search_listings: { Args: { p_filters?: Json; p_sort?: string; p_page?: number; p_ids?: string[] }; Returns: FoundListingRow[] };
      search_operators: { Args: { p_q?: string; p_regions?: string[]; p_strategies?: string[]; p_sort?: string; p_page?: number; p_ids?: string[]; p_record?: string }; Returns: FoundOperatorRow[] };
      operator_records: { Args: { p_ids: string[] }; Returns: OperatorRecordRow[] };
      operator_loan_record: { Args: { p_operator_id: string }; Returns: SharedTrackRecordRow[] };
      operator_past_loans: { Args: { p_operator_id: string }; Returns: SharedPastLoanRow[] };
      save_item: { Args: { p_kind: "project" | "operator"; p_target: string; p_note?: string }; Returns: string };
      create_shortlist: { Args: { p_name: string }; Returns: string };
      save_search: { Args: { p_name: string; p_filters: Json; p_alert: boolean }; Returns: string };
      note_view: { Args: { p_listing_id: string }; Returns: undefined };
      findable_investors: { Args: Record<string, never>; Returns: FindableInvestorRow[] };
      my_introductions: { Args: Record<string, never>; Returns: MyIntroductionRow[] };
      request_introduction: { Args: { p_listing_id: string; p_note: string; p_share?: string[] }; Returns: string };
      settle_file_request: { Args: { p_message_id: number; p_as: string }; Returns: undefined };
      mark_introduction: { Args: { p_introduction_id: string; p_mark: string }; Returns: undefined };
      search_introduction_messages: { Args: { p_words: string }; Returns: { introduction_id: string; message_id: number; sender: DealParty; body: string; created_at: string }[] };
      set_introduction_stage: { Args: { p_introduction_id: string; p_stage: string }; Returns: undefined };
      propose_meeting: { Args: { p_introduction_id: string; p_kind: string; p_starts_at: string; p_minutes: number; p_place: string; p_note: string }; Returns: undefined };
      answer_meeting: { Args: { p_meeting_id: string; p_action: string }; Returns: undefined };
      block_other_side: { Args: { p_introduction_id: string }; Returns: undefined };
      unblock_member: { Args: { p_block_id: string }; Returns: undefined };
      set_file_access: { Args: { p_introduction_id: string; p_file_id: string; p_allowed: boolean }; Returns: undefined };
      mark_file_reviewed: { Args: { p_introduction_id: string; p_file_id: string; p_state: string | null; p_note: string }; Returns: undefined };
      my_contacts: { Args: Record<string, never>; Returns: ContactRow[] };
      save_contact: { Args: { p_contact_id: string; p_stage: string; p_follow_up_on: string | null; p_tags: string[] }; Returns: undefined };
      add_contact_note: { Args: { p_contact_id: string; p_kind: string; p_body: string; p_due_on: string | null }; Returns: undefined };
      change_contact_note: { Args: { p_note_id: string; p_action: string }; Returns: undefined };
      link_loan_to_introduction: { Args: { p_deal_id: string; p_introduction_id: string }; Returns: undefined };
      invite_investor: { Args: { p_listing_id: string; p_ref: string; p_note: string }; Returns: string };
      change_introduction: { Args: { p_introduction_id: string; p_action: IntroductionAction }; Returns: undefined };
      send_introduction_message: { Args: { p_introduction_id: string; p_body: string; p_reply_to?: number | null; p_file_id?: string | null; p_wanted?: string | null }; Returns: undefined };
      introduction_files: { Args: { p_introduction_id: string }; Returns: RoomFileRow[] };
      report_introduction: { Args: { p_introduction_id: string; p_message_id: number | null; p_reason: string }; Returns: undefined };
      add_listing_file: { Args: { p_listing_id: string; p_kind: string; p_name: string; p_size: number; p_made_by?: string; p_dated_on?: string | null; p_expires_on?: string | null; p_replaces?: string | null; p_on_request?: boolean }; Returns: { file_id: string; storage_path: string }[] };
      remove_listing_file: { Args: { p_file_id: string }; Returns: string };
      open_listing_file: { Args: { p_file_id: string }; Returns: string };
      // Server code only (service role).
      listing_file_checked: { Args: { p_file_id: string; p_size: number }; Returns: undefined };
      listing_file_purged: { Args: { p_file_id: string }; Returns: undefined };
      post_deal_update: { Args: { p_deal_id: string; p_percent: number; p_delay_months: number; p_body: string }; Returns: string };
      correct_deal_update: { Args: { p_update_id: string; p_body: string }; Returns: undefined };
      can_review_deal: { Args: { p_deal_id: string }; Returns: boolean };
      write_deal_review: { Args: { p_deal_id: string; p_rating: number; p_body: string; p_scores: Record<string, number> }; Returns: undefined };
      review_waiting: { Args: { p_deal_id: string }; Returns: { written_by: DealParty; opens_at: string }[] };
      other_side_paused: { Args: { p_deal_id: string }; Returns: boolean };
      staff_activity: { Args: { p_before: number | null; p_staff_only: boolean }; Returns: StaffActivityRow[] };
      reply_to_review: { Args: { p_review_id: string; p_body: string }; Returns: undefined };
      operator_reviews: { Args: { p_operator_id: string }; Returns: OperatorReviewRow[] };
      report_update_or_review: { Args: { p_kind: "update" | "review"; p_id: string; p_reason: string }; Returns: undefined };
      set_repayment_route: { Args: { p_deal_id: string; p_route: RepaymentRoute }; Returns: undefined };
      tick_repayment_step: { Args: { p_deal_id: string; p_step: RepaymentStep; p_done: boolean }; Returns: undefined };
      ask_for_extension: { Args: { p_deal_id: string; p_new_due_on: string; p_reason: string }; Returns: string };
      withdraw_extension: { Args: { p_extension_id: string }; Returns: undefined };
      answer_extension: { Args: { p_extension_id: string; p_accept: boolean }; Returns: undefined };
      report_extension: { Args: { p_extension_id: string; p_reason: string }; Returns: undefined };
      name_my_operator: { Args: { p_deal_id: string; p_name: string }; Returns: undefined };
      record_loan_security: { Args: { p_deal_id: string; p_kinds: SecurityKind[]; p_charge_on: string | null }; Returns: undefined };
      loan_company_record: { Args: { p_deal_id: string }; Returns: LoanCompanyRecord[] };
      loan_company_changes: { Args: { p_deal_id: string }; Returns: Omit<CompanyChangeRow, "id" | "operator_id">[] };
      companies_to_watch: { Args: { p_limit: number }; Returns: { company_id: string; company_number: string }[] };
      save_company_read: { Args: { p_company_id: string; p_company: Json; p_officers: Json; p_charges: Json; p_changes: Json }; Returns: undefined };
      add_lender_receipt: { Args: { p_deal_id: string; p_received_on: string; p_capital_pence: number; p_interest_pence: number }; Returns: string };
      label_my_loan: { Args: { p_deal_id: string; p_project: string | null; p_region: string | null; p_strategy: string | null }; Returns: undefined };
      my_loan_labels: { Args: Record<string, never>; Returns: LoanLabelRow[] };
      remind_repayments: { Args: Record<string, never>; Returns: number };
      remove_lender_receipt: { Args: { p_receipt_id: string }; Returns: undefined };
      report_loan_message: { Args: { p_message_id: number; p_reason: string }; Returns: undefined };
      make_two_step_backup_codes: { Args: Record<string, never>; Returns: string[] };
      two_step_backup_codes_left: { Args: Record<string, never>; Returns: number };
      use_two_step_backup_code: { Args: { p_code: string }; Returns: "ok" | "wrong" | "too_many" };
      my_suspension: { Args: Record<string, never>; Returns: string | null };
      ask_for_help: { Args: { p_kind: HelpKind; p_body: string; p_deal_id?: string | null }; Returns: string };
      answer_help_request: { Args: { p_id: string; p_answer: string }; Returns: undefined };
      assign_help_request: { Args: { p_id: string; p_assigned_to: string | null; p_priority: "normal" | "high" }; Returns: undefined };
      note_sign_in: { Args: { p_device: string }; Returns: undefined };
      my_sign_ins: { Args: Record<string, never>; Returns: SignInRow[] };
      end_my_sign_in: { Args: { p_id: string }; Returns: undefined };
      start_membership: { Args: { p_plan: PlanKey }; Returns: string };
      change_membership: { Args: { p_action: "cancel" | "keep" | "switch" | "stay"; p_plan?: PlanKey }; Returns: undefined };
      apply_billing_event: { Args: { p_event_id: string; p_membership: string; p_kind: string; p_at: string; p_details?: Json }; Returns: "applied" | "late" | "repeat" };
      my_membership: { Args: Record<string, never>; Returns: MyMembershipRow[] };
      my_invoices: { Args: Record<string, never>; Returns: InvoiceRow[] };
      membership_list: { Args: Record<string, never>; Returns: MembershipListRow[] };
      count_visit: { Args: { p_name: string; p_source: string }; Returns: undefined };
      count_use: { Args: { p_name: string }; Returns: undefined };
      staff_numbers: { Args: Record<string, never>; Returns: StaffNumberRow[] };
      help_queue: { Args: Record<string, never>; Returns: HelpQueueRow[] };
      staff_find_members: { Args: { p_query: string }; Returns: FoundMemberRow[] };
      staff_member: { Args: { p_user: string }; Returns: StaffMember };
      suspend_member: { Args: { p_user: string; p_reason: string }; Returns: undefined };
      lift_suspension: { Args: { p_user: string; p_reason: string }; Returns: undefined };
      allow_two_step_reset: { Args: { p_user: string; p_reason: string }; Returns: undefined };
      staff_disputed_loans: { Args: Record<string, never>; Returns: DisputedLoanRow[] };
      staff_loan: { Args: { p_deal_id: string }; Returns: StaffLoan };
      mark_notifications_read: { Args: Record<string, never>; Returns: undefined };
      export_my_data: { Args: Record<string, never>; Returns: { [section: string]: Json | undefined } };
      closing_summary: { Args: Record<string, never>; Returns: ClosingSummaryRow[] };
      other_side_closed_at: { Args: { p_deal_id: string }; Returns: string | null };
      retention_preview: { Args: Record<string, never>; Returns: RetentionPreviewRow[] };
      // Server code only (service role).
      close_account: { Args: { p_user: string }; Returns: undefined };
      clean_up_queue: { Args: Record<string, never>; Returns: { files: string[]; photos?: string[]; logins: { user_id: string; keep_profile: boolean }[] } };
      files_deleted: { Args: { p_paths: string[] }; Returns: undefined };
      login_removed: { Args: { p_user: string }; Returns: undefined };
      run_retention: { Args: Record<string, never>; Returns: Partial<Record<RetentionKind, number>> };
      save_operator_business: { Args: { p_type: BusinessType; p_trading_name: string; p_address: string; p_since: number | null }; Returns: undefined };
      save_past_project: { Args: { p_id: string | null; p_fields: PastProjectFields; p_add: boolean }; Returns: string };
      delete_project_draft: { Args: { p_project_id: string }; Returns: undefined };
      add_operator_picture: { Args: { p_kind: ShowcaseKind; p_listing_id: string | null; p_caption: string; p_size: number }; Returns: { picture_id: string; storage_path: string }[] };
      remove_operator_picture: { Args: { p_picture_id: string }; Returns: string };
      operator_picture_checked: { Args: { p_picture_id: string; p_size: number }; Returns: boolean };
      operator_pictures_for: { Args: { p_operator_ids: string[]; p_listing_ids: string[] }; Returns: ShownPicture[] };
      open_showcase_picture: { Args: { p_picture_id: string }; Returns: string | null };
      set_operator_address: { Args: { p_address: string }; Returns: undefined };
      operator_at: { Args: { p_address: string }; Returns: string | null };
      report_operator: { Args: { p_operator_id: string; p_reason: string }; Returns: undefined };
      add_project_picture: { Args: { p_project_id: string; p_caption: string; p_size: number }; Returns: { picture_id: string; storage_path: string }[] };
      remove_project_picture: { Args: { p_picture_id: string }; Returns: string };
      open_project_picture: { Args: { p_picture_id: string }; Returns: string | null };
      operator_past_projects: { Args: { p_operator_id: string }; Returns: OperatorPastProjectRow[] };
      report_past_project: { Args: { p_project_id: string; p_reason: string }; Returns: undefined };
      save_investor_profile: { Args: { p_experience: InvestorExperience; p_category: InvestorCategory; p_capital_band: InvestorCapitalBand; p_risks_read: boolean }; Returns: undefined };
      verification_open: { Args: Record<string, never>; Returns: boolean };
      save_member_details: { Args: { p_legal_name: string; p_phone: string; p_residence: string; p_address: string; p_lends_as: string; p_company_number: string | null }; Returns: undefined };
      my_applications: { Args: Record<string, never>; Returns: MemberApplicationRow[] };
      submit_application: { Args: { p_role: string }; Returns: string };
      answer_application: { Args: { p_role: string; p_action: "reply" | "withdraw" | "appeal"; p_body?: string | null }; Returns: undefined };
      application_queue: { Args: Record<string, never>; Returns: ApplicationQueueRow[] };
      application_case: { Args: { p_id: string }; Returns: ApplicationCase };
      record_application_check: { Args: { p_id: string; p_kind: string; p_outcome: string; p_method: string; p_scope: string }; Returns: undefined };
      decide_application: { Args: { p_id: string; p_action: ApplicationDecision; p_body?: string | null }; Returns: undefined };
      // Server code only (service role).
      record_provider_check: { Args: { p_id: string; p_kind: string; p_outcome: string; p_provider: string; p_ref: string; p_scope: string }; Returns: undefined };
      remind_expiring_checks: { Args: Record<string, never>; Returns: number };
      my_monthly_drafts: { Args: Record<string, never>; Returns: MonthlyDraftRow[] };
      send_monthly_updates: { Args: { p_month: string; p_items: Json }; Returns: number };
      remind_monthly_updates: { Args: Record<string, never>; Returns: number };
      invitation_requests_open: { Args: Record<string, never>; Returns: boolean };
      request_invitation: { Args: { p_email: string; p_side: string; p_about: string; p_name?: string }; Returns: undefined };
      answer_invitation_request: { Args: { p_request_id: string; p_invite: boolean }; Returns: string | null };
      contact_form_open: { Args: Record<string, never>; Returns: boolean };
      send_contact_message: { Args: { p_email: string; p_topic: string; p_body: string }; Returns: string };
      answer_contact_message: { Args: { p_message_id: string; p_note: string }; Returns: undefined };
      // Server code only (service role).
      project_picture_checked: { Args: { p_picture_id: string; p_size: number }; Returns: undefined };
      my_track_record_share_views: { Args: Record<string, never>; Returns: { share_id: string; views: number }[] };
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
