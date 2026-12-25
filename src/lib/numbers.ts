import type { StaffNumberRow } from "./database.types";

/** Words for staff_numbers(). Every total is worked out in the database, which decides what to hide. */
const PAGE_WORDS: [name: string, words: string][] = [
  ["visit_home", "Home page opened"],
  ["visit_for_investors", "Page for investors opened"],
  ["visit_for_operators", "Page for operators opened"],
  ["visit_marketplace", "Marketplace demonstration opened"],
  ["visit_pricing", "Pricing opened"],
  ["visit_help", "Help centre opened"],
  ["visit_apply_opened", "Early access form opened"],
  ["visit_apply_started", "Early access form begun"],
];
export type NumberPart = { title: string; note: string; rows: [name: string, words: string, unit?: "percent" | "days" | "pounds"][] };
export const NUMBER_PARTS: NumberPart[] = [
  {
    title: "Investors and operators meeting",
    note: "The number that matters most: both people wrote to each other after an introduction was accepted. We count only that both wrote, not what they wrote.",
    rows: [
      ["connections", "Meaningful connections"],
      ["connections_ever", "Meaningful connections since the start (not just 30 days)"],
      ["days_to_connection", "Middle time from asking to both having written", "days"],
      ["introductions_asked", "Introductions asked for"],
      ["introductions_accepted", "Introductions accepted"],
      ["introductions_accepted_percent", "Share accepted, of those asked for", "percent"],
      ["met_again", "Pairs with more than one loan together (now)"],
    ],
  },
  {
    title: "Checks and approval",
    note: "Approved now means every check is in date. It says nothing about whether somebody will repay.",
    rows: [
      ["applied", "Applied"],
      ["waiting_for_us", "Waiting for us (now)"],
      ["waiting_for_them", "Waiting for them (now)"],
      ["decided", "Decided"],
      ["approved_percent", "Share approved, of those decided", "percent"],
      ["days_to_decide", "Middle time from applying to a decision", "days"],
      ["approved_now", "Approved (now)"],
      ["checks_run_out", "Approved, but a check has run out or they are paused (now)"],
    ],
  },
  {
    title: "Finding us and joining",
    note: "Page counts are times opened, not people. Compare each line with the next to see where people stop.",
    rows: [
      ...PAGE_WORDS.map(([n, w]) => [n, w] as [string, string]),
      ["requests_sent", "Early access requests sent"],
      ["requests_confirmed", "Early access requests confirmed by email"],
      ["visit_sign_up_opened", "Sign-up page opened"],
      ["accounts_opened", "Accounts opened"],
    ],
  },
  {
    title: "Looking for projects and operators",
    note: "Totals across every investor, never one person's, up to the end of yesterday and rounded down to ten. Hidden until at least 20 investors are approved and the total is at least 50.",
    rows: [
      ["use_search", "Searches with results"],
      ["use_search_empty", "Searches that found nothing"],
      ["use_project_opened", "Projects opened"],
      ["use_operator_opened", "Operator profiles opened"],
      ["use_saved", "Saves"],
      ["use_compared", "Comparisons"],
    ],
  },
  {
    title: "Membership",
    note: "Before VAT. The cost of finding each member is not here, because what is spent on advertising is not recorded.",
    rows: [
      ["members_paying", "Paying, including payments that failed (now)"],
      ["members_trying", "In a free trial (now)"],
      ["members_payment_failed", "Payment failed (now)"],
      ["members_leaving", "Cancelled, still running (now)"],
      ["members_left", "Left"],
      ["trials_kept_percent", "Share of finished trials that went on to pay (since the start)", "percent"],
      ["monthly_income_pounds", "Monthly income (now)", "pounds"],
      ["founding_places_taken", "Founding places taken, of 50"],
    ],
  },
];

const SIDES: Record<string, string> = {
  investor: "investors", operator: "operators", direct: "direct", search_engine: "search engines", social: "social networks", other_site: "other sites", this_site: "from another page here",
};
const show = (n: number, unit?: string) => {
  const s = n.toLocaleString("en-GB");
  return unit === "percent" ? `${s}%` : unit === "pounds" ? `£${s}` : unit === "days" ? `${s} ${n === 1 ? "day" : "days"}` : s;
};

/** "12 (investors 9, operators 3)". Shares and times are never added together. */
export function numberText(rows: StaffNumberRow[], name: string, unit?: "percent" | "days" | "pounds"): string {
  const mine = rows.filter((r) => r.name === name);
  if (mine.some((r) => r.hidden)) return "Too few to show";
  if (!mine.length) return unit === "percent" || unit === "days" ? "Nothing yet" : show(0, unit);
  const parts = mine.filter((r) => r.side).map((r) => `${SIDES[r.side] ?? r.side} ${show(r.amount ?? 0, unit)}`);
  if (unit === "percent" || unit === "days") return parts.length ? parts.join(", ") : show(mine[0].amount ?? 0, unit);
  const total = show(mine.reduce((n, r) => n + (r.amount ?? 0), 0), unit);
  return parts.length ? `${total} (${parts.join(", ")})` : total;
}
