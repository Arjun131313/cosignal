import type { Operator } from "./marketplace";

/**
 * A copy of a track record carries the day it was made, the day it stops being
 * current, and a code worked out from its figures. Anyone holding the copy can
 * type the code in to see whether the figures still match.
 *
 * The code spots a copy that is old or was changed by mistake. It is not a
 * signature: someone determined could work one out, and the page says so.
 */

export const VALID_DAYS = 90;
const DAY = 86_400_000;

export const validUntil = (made: string) => new Date(Date.parse(made) + VALID_DAYS * DAY).toISOString().slice(0, 10);

type Figures = Pick<Operator, "slug" | "completed" | "raised" | "repaid" | "outstanding" | "loansDue" | "repaidOnTime" | "lateRepayments" | "defaults" | "disputes">;

/** The figures on the copy, in a fixed order. Adding a figure to the page means adding it here. */
const parts = (o: Figures) => [o.slug, o.completed, o.raised.self, o.raised.both, o.raised.verified, o.repaid.self, o.repaid.both, o.repaid.verified, o.outstanding, o.loansDue, o.repaidOnTime, o.lateRepayments, o.defaults, o.disputes.open, o.disputes.resolved];

/** FNV-1a, shown as six letters and digits. */
function short(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(36).toUpperCase().padStart(7, "0").slice(-6);
}

export const recordCode = (o: Figures, made: string) => `${made.replaceAll("-", "")}-${short([made, ...parts(o)].join("|"))}`;

export type CodeCheck = "current" | "out_of_date" | "changed" | "unreadable";

export function checkCode(o: Figures, code: string, today: string): CodeCheck {
  const m = /^(\d{4})(\d{2})(\d{2})-([0-9A-Z]{6})$/.exec(code.trim().toUpperCase());
  const made = m ? `${m[1]}-${m[2]}-${m[3]}` : "";
  if (!m || Number.isNaN(Date.parse(made)) || made > today) return "unreadable";
  if (recordCode(o, made) !== m[0]) return "changed";
  return today > validUntil(made) ? "out_of_date" : "current";
}
