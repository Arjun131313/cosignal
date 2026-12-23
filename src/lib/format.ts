const DATE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" });
const DATE_TIME = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/London",
});

function toDate(value: string | Date): Date | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  // Plain dates (2027-03-03) are calendar dates: read them as UTC noon so no timezone shifts the day.
  const d = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00Z`) : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** "3 March 2027" */
export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "Not recorded";
  const d = toDate(value);
  return d ? DATE.format(d) : "Not recorded";
}

/** "March 2027" */
export function formatMonth(value: string | Date | null | undefined): string {
  return formatDate(value).replace(/^\d+ /, "");
}

/** "3 March 2027 at 14:05" (UK time) */
export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return "Not recorded";
  const d = toDate(value);
  if (!d) return "Not recorded";
  return DATE_TIME.format(d).replace(", ", " at ");
}

/** "14:05" (UK time) */
export function formatTime(value: string): string {
  return formatDateTime(value).split(" at ")[1] ?? "";
}

/** "£1,250,000" */
export function formatPounds(amount: number): string {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 }).format(amount);
}

/** Companies House statuses arrive as kebab-case ("voluntary-arrangement"). */
export function humaniseStatus(status: string | null | undefined): string {
  if (!status) return "Unknown";
  const s = status.replace(/-/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}
