"use client";

import { useDash } from "@/components/dashboards/store";
import { formatDate } from "@/lib/format";

/** Shown beside a review the operator has asked staff to look at. The review stays up. */
export function ReviewChallenge({ id }: { id: string }) {
  const c = useDash().challenges[id];
  if (!c) return null;
  return (
    <p className="mt-3 border-l-2 border-amber-600 pl-3 text-sm text-ink-700" data-testid="review-challenged">
      The operator challenged this review on {formatDate(c.at)}: {c.ground.toLowerCase()}. It stays here and still counts while it is looked at.
    </p>
  );
}
