"use client";

import { useState } from "react";
import { MessageSquareQuote } from "lucide-react";
import type { Operator } from "@/lib/marketplace";
import { formatDate } from "@/lib/format";
import { REVIEW_ORDERS, orderReviews, type ReviewOrder } from "@/lib/review-order";
import { Stars } from "./primitives";
import { ReviewChallenge } from "./review-challenge";
import { cx } from "../ui";

/** Every review, newest first until somebody asks for another order. A filter always says how many it leaves out. */
export function ReviewList({ reviews, replyFrom }: { reviews: Operator["reviews"]; replyFrom: string }) {
  const [order, setOrder] = useState<ReviewOrder>("newest");
  const [stars, setStars] = useState(0);
  const shown = orderReviews(reviews, order, stars);
  const given = [5, 4, 3, 2, 1].map((s) => ({ s, n: reviews.filter((r) => r.rating === s).length })).filter((x) => x.n);
  return (
    <div>
      {reviews.length > 1 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div role="group" aria-label="Show reviews by rating" className="flex flex-wrap gap-1.5">
            {[{ s: 0, n: reviews.length }, ...(given.length > 1 ? given : [])].map(({ s, n }) => (
              <button
                key={s}
                type="button"
                aria-pressed={stars === s}
                onClick={() => setStars(s)}
                className={cx("h-9 rounded-lg px-3 text-sm font-medium ring-1 ring-inset transition-colors", stars === s ? "bg-ink-900 text-white ring-ink-900" : "bg-white text-ink-800 ring-line hover:ring-ink-300")}
              >
                {s ? `${s} ${s === 1 ? "star" : "stars"}` : "All"} <span className="num font-normal">({n})</span>
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm text-ink-600">
            Order
            <select value={order} onChange={(e) => setOrder(e.target.value as ReviewOrder)} className="control w-auto">
              {Object.entries(REVIEW_ORDERS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      <p role="status" className={cx("text-sm text-ink-600", shown.length === reviews.length ? "sr-only" : "mb-4")}>
        Showing {shown.length} of {reviews.length} reviews.
      </p>
      <ul className="space-y-4">
        {shown.map((r) => (
          <li key={r.id} className="border-t border-line pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Stars value={r.rating} size={13} />
              <span className="text-sm text-ink-600">{formatDate(r.date)}</span>
            </div>
            <p className="mt-2 max-w-[65ch] leading-relaxed text-ink-800">&ldquo;{r.text}&rdquo;</p>
            <p className="mt-3 flex flex-wrap items-center gap-x-3 text-sm text-ink-600">
              <span>{r.author}</span>
              <span>Loan confirmed by both sides</span>
            </p>
            <ReviewChallenge id={r.id} />
            {r.reply && (
              <div className="mt-3 rounded-xl bg-paper px-4 py-3 text-ink-700">
                <p className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-ink-900">
                  <MessageSquareQuote size={15} aria-hidden="true" /> Reply from {replyFrom}
                </p>
                {r.reply}
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
