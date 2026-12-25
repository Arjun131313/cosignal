import type { MonthlyReportRow, RepaymentRow } from "./database.types";
import { EVENT_LABELS } from "./milestones";

/**
 * Repayment tools: figures for the dashboard, the maturity calendar, the
 * calendar file and the monthly report. The database decides every outcome
 * (supabase/migrations/20261218000007_repayment_tools.sql); this only groups
 * and labels. Nothing here sends anything or moves money.
 */

const DAY = 86_400_000;

function utc(date: string): number {
  return Date.parse(`${date.slice(0, 10)}T00:00:00Z`);
}

/** Whole days from `today` to `due` (negative when past due). */
export function daysUntil(due: string, today: string): number {
  return Math.round((utc(due) - utc(today)) / DAY);
}

const open = (r: RepaymentRow) => r.deal_status === "active" && (r.outcome === "outstanding" || r.outcome === "overdue");

export type RepaymentSummary = {
  openLoans: number;
  openPounds: number;
  dueWithin90Days: number;
  dueWithin90DaysPounds: number;
  overdue: number;
  overduePounds: number;
  repaid: number;
  awaitingOtherSide: number;
};

export function summarise(rows: readonly RepaymentRow[], today: string): RepaymentSummary {
  const openRows = rows.filter(open);
  const soon = openRows.filter((r) => r.outcome === "outstanding" && daysUntil(r.due_on, today) <= 90);
  const overdue = openRows.filter((r) => r.outcome === "overdue");
  const sum = (xs: RepaymentRow[]) => xs.reduce((t, r) => t + r.amount_pounds, 0);
  return {
    openLoans: openRows.length,
    openPounds: sum(openRows),
    dueWithin90Days: soon.length,
    dueWithin90DaysPounds: sum(soon),
    overdue: overdue.length,
    overduePounds: sum(overdue),
    repaid: rows.filter((r) => r.transfer_confirmed && (r.outcome === "repaid_on_time" || r.outcome === "repaid_late" || r.outcome === "repaid")).length,
    awaitingOtherSide: rows.filter((r) => r.deal_status === "invited").length,
  };
}

/** Open loans grouped by the month they fall due, earliest first. Past-due loans come first under "Past due". */
export function maturityMonths(rows: readonly RepaymentRow[]): { key: string; rows: RepaymentRow[] }[] {
  const groups = new Map<string, RepaymentRow[]>();
  for (const r of [...rows].filter(open).sort((a, b) => a.due_on.localeCompare(b.due_on))) {
    const key = r.outcome === "overdue" ? "overdue" : r.due_on.slice(0, 7);
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  return [...groups.entries()].map(([key, rows]) => ({ key, rows }));
}

/** "2026-12" for the month containing `date`, and the months either side. */
export function monthKey(date: string): string {
  return date.slice(0, 7);
}

export function shiftMonth(key: string, by: number): string {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Accepts "2026-12"; anything else falls back to `fallback`. */
export function parseMonth(value: string | undefined, fallback: string): string {
  return value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) ? value : fallback;
}

export type ReportLine = { when: string; text: string; note: string | null; kind: MonthlyReportRow["kind"] };
export type ReportLoan = { dealId: string; title: string; lines: ReportLine[] };

/** One section per loan, in plain words: "You confirmed: Funds transferred independently". */
export function reportSections(rows: readonly MonthlyReportRow[]): ReportLoan[] {
  const byDeal = new Map<string, ReportLoan>();
  for (const r of rows) {
    const who = r.party === r.my_side ? "You" : r.party === "operator" ? "The operator" : "The investor";
    const loan = byDeal.get(r.deal_id) ?? { dealId: r.deal_id, title: r.title, lines: [] };
    loan.lines.push({ when: r.recorded_at, text: `${who} ${EVENT_LABELS[r.kind]}: ${r.step_title}`, note: r.note, kind: r.kind });
    byDeal.set(r.deal_id, loan);
  }
  return [...byDeal.values()];
}

/** Escape text for an iCalendar field (RFC 5545 section 3.3.11). */
export function icsText(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r\n|\r|\n/g, "\\n");
}

/**
 * A calendar file with one all-day entry per open loan on its due date, and a
 * reminder 14 days before. If the member's calendar syncs online, the loan
 * names are stored there too, and the page says so.
 */
export function repaymentCalendar(rows: readonly RepaymentRow[], brand: string, now: Date): string {
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const events = rows.filter(open).map((r) => {
    const day = r.due_on.slice(0, 10).replace(/-/g, "");
    const next = new Date(utc(r.due_on) + DAY).toISOString().slice(0, 10).replace(/-/g, "");
    return [
      "BEGIN:VEVENT",
      `UID:${r.deal_id}-due@${brand.toLowerCase()}`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${day}`,
      `DTEND;VALUE=DATE:${next}`,
      `SUMMARY:${icsText(`Repayment due: ${r.title}`)}`,
      `DESCRIPTION:${icsText(`Due date from the terms you recorded on ${brand}. Confirm it there once repaid. ${brand} never holds or moves money.`)}`,
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      "TRIGGER:-P14D",
      `DESCRIPTION:${icsText(`Repayment due in 14 days: ${r.title}`)}`,
      "END:VALARM",
      "END:VEVENT",
    ].join("\r\n");
  });
  return ["BEGIN:VCALENDAR", "VERSION:2.0", `PRODID:-//${brand}//Repayments//EN`, "CALSCALE:GREGORIAN", ...events, "END:VCALENDAR", ""].join("\r\n");
}
