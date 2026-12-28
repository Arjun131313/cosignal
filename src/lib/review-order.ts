export const REVIEW_ORDERS = { newest: "Newest first", lowest: "Lowest rating first", highest: "Highest rating first" } as const;
export type ReviewOrder = keyof typeof REVIEW_ORDERS;

/** Reviews in the order asked for, newest first among equals. `stars` of 0 keeps every rating. */
export function orderReviews<R extends { rating: number; date: string }>(reviews: readonly R[], order: ReviewOrder, stars = 0): R[] {
  const by = { newest: () => 0, lowest: (a: R, b: R) => a.rating - b.rating, highest: (a: R, b: R) => b.rating - a.rating }[order];
  return reviews.filter((r) => !stars || r.rating === stars).sort((a, b) => by(a, b) || b.date.localeCompare(a.date));
}
