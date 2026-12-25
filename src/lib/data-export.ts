import { BRAND } from "./brand";
import type { Json } from "./database.types";
import { formatDate, formatDateTime } from "./format";

/** Turns the member's own data, as export_my_data() returns it, into a page they can read. Pure, so it can be tested. */

/** Every section of the copy, in reading order, with its heading. */
export const EXPORT_SECTIONS: readonly [key: string, heading: string][] = [
  ["account", "Your account"],
  ["earlier_names", "Earlier names on your account"],
  ["roles", "Your roles"],
  ["business", "Your business"],
  ["companies", "Your companies"],
  ["company_letters", "Letters to your company's registered office"],
  ["unlinked_companies", "Companies you unlinked that we still hold on file"],
  ["checks", "Results of checks"],
  ["details_for_checks", "Details you gave for your checks"],
  ["applications", "Your applications, and what was checked"],
  ["loan_records", "Loan records"],
  ["past_loans", "Past loans"],
  ["properties", "Your properties"],
  ["budget_figures_and_photos", "Budget figures and photos sent with loan updates"],
  ["monthly_updates", "Monthly updates, and what the record said"],
  ["repayment_plans", "Repayment plans on your loans"],
  ["requests_for_more_time", "Requests for more time on your loans"],
  ["loan_security", "What secures your loans"],
  ["company_charges", "Charges on your companies, from Companies House"],
  ["company_changes", "Changes to your companies' public record"],
  ["payments_received", "Payments you noted as received"],
  ["who_you_lent_to", "Your notes of who you lent to"],
  ["your_loan_labels", "Your labels for each loan (project, area and strategy)"],
  ["loan_invitations_waiting", "Loans waiting for you to join"],
  ["accounts_opened_by_your_invitations", "When people opened accounts with your loan invitations"],
  ["track_record_links", "Track record links you made"],
  ["past_projects", "Your past projects"],
  ["profile_pictures", "Pictures on your profile and listings"],
  ["profile_addresses", "Addresses you chose for your profile"],
  ["listings", "Your listings"],
  ["investor_questionnaire", "Your answers about yourself as an investor"],
  ["investor_preferences", "What you told us you look for"],
  ["saved_projects_and_operators", "Projects and operators you saved, with your notes"],
  ["shortlists", "Your shortlists"],
  ["saved_searches", "Searches you saved"],
  ["recently_viewed", "Projects you opened recently (the last 20)"],
  ["introductions", "Introductions"],
  ["people_you_blocked", "People you blocked"],
  ["investors_you_deal_with", "Investors you are dealing with"],
  ["reports_you_made", "Reports you sent us"],
  ["help_requests", "Questions and complaints you sent us"],
  ["memberships", "Your membership and invoices"],
  ["suspensions", "Times your account was suspended"],
  ["sign_ins", "When you signed in, and the kind of device (last 90 days)"],
  ["backup_codes", "Backup codes for two-step sign-in (dates only)"],
  ["messages_to_us", "Messages you sent us through the contact form"],
  ["notifications", "Notifications"],
  ["email_choices", "How you want alerts by email"],
  ["emails", "Emails we sent you (what sort and when)"],
  ["invitation", "Invitations sent to you or used by you"],
  ["test_login", "Whether this is a test login"],
  ["pilot_list", "Email list, if you joined it before you had an account"],
  ["activity_log", "Log of your actions"],
];

/** Said in both files and on the page, so nobody takes the copy for more than it is. */
export const NOT_IN_COPY = [
  "The PDF files on your listings and the photos on your profile, listings, past projects and loan updates. You can open those from each page.",
  "Reports other members sent us about you, and our staff's notes when they review a report, a loan or an account, or answer a message.",
  "Messages sent through the contact form without signing in, because we cannot be sure who wrote them.",
  "The name of a project or operator you saved that you can no longer see. Your note on it is in the copy.",
  "The words of anything you reported. The copy shows your reason and whether staff have answered.",
  "Private notes an operator keeps about you. Ask that operator for a copy; you may have a legal right to one.",
  "The name of an investor, if the introduction between you was never accepted. While introductions are switched off for you, the copy has only your own side of them.",
  "Your two-step sign-in device, and the security log of the service that runs our sign-in, which can include your name and email address.",
  "The details beside each entry in the log of your actions. The copy shows the action and the time.",
] as const;

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const label = (key: string) => {
  const s = key.replace(/_/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
};

function value(v: string | number | boolean): string {
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (typeof v === "number") return String(v);
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return formatDate(v);
  if (/^\d{4}-\d{2}-\d{2}T[\d:.]+(Z|[+-]\d{2}:\d{2})$/.test(v)) return formatDateTime(v);
  return escape(v);
}

/** The database returns fields in no useful order: names first, then plain facts, then lists. */
const place = (key: string, v: Json | undefined) => (["name", "title", "development"].includes(key) ? 0 : v !== null && typeof v === "object" ? 2 : 1);

function render(v: Json | undefined): string {
  if (v === null || v === undefined || v === "") return "Nothing recorded";
  if (Array.isArray(v)) return v.length ? `<ol>${v.map((x) => `<li>${render(x)}</li>`).join("")}</ol>` : "Nothing recorded";
  if (typeof v === "object") return `<dl>${Object.entries(v).sort(([a, x], [b, y]) => place(a, x) - place(b, y)).map(([k, x]) => `<dt>${escape(label(k))}</dt><dd>${render(x)}</dd>`).join("")}</dl>`;
  return value(v);
}

export function exportAsPage(data: Record<string, Json | undefined>, madeAt: Date): string {
  const known = new Set(EXPORT_SECTIONS.map(([k]) => k));
  const sections = [...EXPORT_SECTIONS, ...Object.keys(data).filter((k) => !known.has(k)).map((k) => [k, label(k)] as const)];
  return `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Your ${BRAND} data</title>
<style>
body{font:16px/1.5 system-ui,sans-serif;color:#121926;max-width:48rem;margin:2rem auto;padding:0 1rem}
h2{border-top:1px solid #cdd5df;padding-top:1.5rem;margin-top:2rem}
dl{display:grid;grid-template-columns:minmax(7rem,13rem) 1fr;gap:.25rem 1rem;margin:0}
dt{color:#4b5565}dd{margin:0;white-space:pre-line;overflow-wrap:anywhere;min-width:0}
ol{padding-left:1.25rem;margin:0}li{margin-bottom:.75rem}
@media(max-width:36rem){dl{grid-template-columns:1fr}dd{margin-bottom:.5rem}}
</style>
</head>
<body><main>
<h1>Your ${BRAND} data</h1>
<p>Copied on ${formatDateTime(madeAt)}, UK time. This file has private details about you and the people you deal with, so keep it somewhere private.</p>
<p>Loan records show what each side entered. We do not check them against bank records.</p>
<h2>What is not in this copy</h2>
<ul>${NOT_IN_COPY.map((t) => `<li>${escape(t)}</li>`).join("")}</ul>
${sections.map(([k, h]) => `<h2>${escape(h)}</h2>\n<div>${render(data[k])}</div>`).join("\n")}
</main></body>
</html>
`;
}

export function exportAsJson(data: Record<string, Json | undefined>, madeAt: Date): string {
  return JSON.stringify({ made_at: madeAt.toISOString(), not_in_this_copy: NOT_IN_COPY, ...data }, null, 2);
}
