import { REVIEW_POINTS } from "./reviews";
import type { Review } from "./marketplace/types";

/** An average of one or two scores says little, so points are averaged only from this many reviews. */
export const MIN_SCORED = 3;

export type PointAverage = { label: string; average: number; lowest: number };

/** The average for each point across an operator's reviews, or null while there are too few to average. */
export function pointAverages(reviews: readonly Pick<Review, "points">[]): PointAverage[] | null {
  const scored = reviews.flatMap((r) => (r.points?.length === REVIEW_POINTS.investor.length ? [r.points] : []));
  if (scored.length < MIN_SCORED) return null;
  return REVIEW_POINTS.investor.map(([, label], i) => {
    const all = scored.map((p) => p[i]);
    return { label, average: Math.round((all.reduce((t, n) => t + n, 0) / all.length) * 10) / 10, lowest: Math.min(...all) };
  });
}
