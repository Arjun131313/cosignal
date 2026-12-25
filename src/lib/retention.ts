import type { RetentionKind } from "./database.types";

/** Words for the staff page. The periods themselves live in the database (retention_periods). */
export const RETENTION_KINDS: Record<RetentionKind, { label: string; from: string }> = {
  loan_records: { label: "Loans repaid on time, with no delay, dispute or staff flag", from: "from the day both sides confirmed repayment" },
  loan_records_negative: { label: "Loans with a delay, dispute or staff flag, repaid late or not confirmed as repaid", from: "from the end of the loan" },
  past_loans: { label: "Past loans brought in afterwards", from: "from the day they were added" },
  introductions: { label: "Introductions and their messages", from: "after they end" },
  checks: { label: "Results of checks", from: "after they run out" },
  reports: { label: "Reports from members", from: "after staff answer them" },
  audit_log: { label: "Log of actions", from: "from each action" },
  notifications: { label: "Notifications", from: "from each one" },
  invitations: { label: "Invitations", from: "after they are used, withdrawn or run out" },
  invitation_requests: { label: "Applications for early access", from: "from when they asked, or when we invited them" },
  contact_messages: { label: "Messages from the contact form", from: "after staff answer them" },
  help_questions: { label: "Questions to our staff, and the answers", from: "after staff answer them" },
  complaints: { label: "Complaints, and the answers", from: "after staff answer them" },
  applications: { label: "Applications we turned down or that were withdrawn", from: "after the decision" },
  emails: { label: "Record of emails sent. The address and contents go as soon as one is sent", from: "from each one" },
  memberships: { label: "Memberships and invoices (tax rules set how long these must be kept)", from: "after the membership ends" },
  pilot_list: { label: "Email list for people who are not members", from: "from joining the list" },
};

/** "6 years", "1 year" (stored as 12 months). No period means nobody has decided yet, so nothing is deleted. */
export function describePeriod(keepFor: string | null): string {
  if (!keepFor) return "Not decided";
  return keepFor.replace(/\bmons?\b/, (m) => (m === "mon" ? "month" : "months"));
}
