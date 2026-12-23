import type { DealParty } from "./database.types";

/** The points each side scores, from the founder's brief. The keys match review_score_names() in the database. */
export const REVIEW_POINTS: Record<DealParty, readonly (readonly [key: string, label: string])[]> = {
  // Written by the investor, about the operator.
  investor: [
    ["communication", "Communication"],
    ["transparency", "Openness"],
    ["professionalism", "Professionalism"],
    ["accurate_reporting", "Accurate reporting"],
    ["kept_to_terms", "Kept to the agreed terms"],
    ["repaid_on_time", "Repaid on time"],
  ],
  // Written by the operator, about the investor.
  operator: [
    ["reliability", "Reliability"],
    ["communication", "Communication"],
    ["professionalism", "Professionalism"],
    ["timeliness", "Did things on time"],
    ["kept_commitments", "Kept their commitments"],
  ],
};

export type ReviewScores = Record<string, number>;

/** Every point for that side with a whole number from 1 to 5, or null if any is missing. */
export function readScores(side: DealParty, get: (name: string) => string): ReviewScores | null {
  const out: ReviewScores = {};
  for (const [key] of REVIEW_POINTS[side]) {
    const v = get(`score_${key}`).trim();
    if (!/^[1-5]$/.test(v)) return null;
    out[key] = Number(v);
  }
  return out;
}

export function scoreLines(side: DealParty, scores: ReviewScores | null): { label: string; score: number }[] {
  if (!scores) return [];
  return REVIEW_POINTS[side].flatMap(([key, label]) => (typeof scores[key] === "number" ? [{ label, score: scores[key] }] : []));
}
