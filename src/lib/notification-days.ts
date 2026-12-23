import { formatDate } from "./format";

/** Notifications under the day they arrived (UK time), in the order given. */
export function byDay<T extends { created_at: string }>(rows: readonly T[]): { day: string; items: T[] }[] {
  const days = new Map<string, T[]>();
  for (const r of rows) {
    const day = formatDate(r.created_at);
    days.set(day, [...(days.get(day) ?? []), r]);
  }
  return [...days].map(([day, items]) => ({ day, items }));
}
