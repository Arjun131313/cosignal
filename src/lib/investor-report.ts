import { INVESTOR_ACTIVITY, INVESTOR_LOANS, developmentBySlug, operatorBySlug, type DemoLoan } from "./marketplace";
import { DEMO_AS_AT } from "./follow-up";

/** One month for the demonstration investor, worked out from the same loans and events as the dashboard. */

/** Months the demonstration can report on, newest first. The newest is not finished. */
export const REPORT_MONTHS = ["2026-12", "2026-11", "2026-10", "2026-09", "2026-08"] as const;

const DAY = 86_400_000;
export const monthEnd = (month: string) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).toISOString().slice(0, 10);
const plusDays = (d: string, n: number) => new Date(Date.parse(d) + n * DAY).toISOString().slice(0, 10);

export type ReportLoan = { id: string; project: string; operator: string; capital: number; due: string; lentThisMonth: boolean };
export type InvestorReport = {
  month: string;
  /** The day the figures are for: the end of the month, or today if it is not over. */
  asAt: string;
  finished: boolean;
  loans: ReportLoan[];
  lent: number;
  newlyLent: number;
  repaid: number;
  dueSoon: ReportLoan[];
  events: { date: string; text: string }[];
  /** Steps one side has confirmed and the other has not. Known for today only, so past months leave it out. */
  waiting: { loan: string; step: string }[] | null;
};

export function investorReport(month: string, loans: readonly DemoLoan[] = INVESTOR_LOANS): InvestorReport | null {
  if (!(REPORT_MONTHS as readonly string[]).includes(month)) return null;
  const end = monthEnd(month);
  const finished = end <= DEMO_AS_AT;
  const asAt = finished ? end : DEMO_AS_AT;
  const inMonth = (d: string) => d.startsWith(month) && d <= asAt;
  // Every repaid loan in the demonstration was repaid by its due date.
  const back = (l: DemoLoan) => l.status === "Repaid" && l.due <= asAt;
  const live = loans
    .filter((l) => l.start <= asAt && !back(l))
    .sort((a, b) => a.due.localeCompare(b.due))
    .map((l) => ({ id: l.id, project: developmentBySlug(l.developmentSlug)!.title, operator: operatorBySlug(l.operatorSlug)!.company, capital: l.capital, due: l.due, lentThisMonth: inMonth(l.start) }));
  const sum = (x: readonly { capital: number }[]) => x.reduce((t, l) => t + l.capital, 0);
  return {
    month,
    asAt,
    finished,
    loans: live,
    lent: sum(live),
    newlyLent: sum(live.filter((l) => l.lentThisMonth)),
    repaid: sum(loans.filter((l) => l.status === "Repaid" && inMonth(l.due))),
    dueSoon: live.filter((l) => l.due <= plusDays(asAt, 90)),
    events: INVESTOR_ACTIVITY.filter((a) => inMonth(a.date) && a.kind !== "message").map(({ date, text }) => ({ date, text })),
    waiting: finished ? null : loans.flatMap((l) => l.milestones.filter((m) => m.op !== m.inv).map((m) => ({ loan: l.id, step: m.label }))),
  };
}
