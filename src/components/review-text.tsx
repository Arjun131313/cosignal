import type { DealParty } from "@/lib/database.types";
import { scoreLines, type ReviewScores } from "@/lib/reviews";

/** One review and its reply. The ratings always show, even when staff have removed the wording. */
export function ReviewText({ rating, scores, writtenBy, afterOpening, body, removed, when, reply, replyRemoved, replyFrom }: { rating: number; scores: ReviewScores | null; writtenBy: DealParty; afterOpening: boolean; body: string; removed: boolean; when: string; reply: string | null; replyRemoved: boolean; replyFrom: string }) {
  const lines = scoreLines(writtenBy, scores);
  return (
    <div className="text-sm">
      <p>
        <span className="font-semibold">{rating} out of 5</span> <span className="text-ink-500">{when}</span>
      </p>
      {lines.length > 0 && (
        <dl className="mt-2 grid max-w-xl gap-x-8 gap-y-1 sm:grid-cols-2">
          {lines.map((l) => (
            <div key={l.label} className="flex justify-between gap-3 border-b border-line/70 py-1">
              <dt className="text-ink-700">{l.label}</dt>
              <dd className="num font-semibold">{l.score} of 5</dd>
            </div>
          ))}
        </dl>
      )}
      <p className="mt-2 whitespace-pre-line break-words text-ink-700">{removed ? "Our staff removed the wording after a report. The ratings stay." : body}</p>
      {afterOpening && <p className="mt-1 text-ink-500">Written after the other side&rsquo;s review could be read.</p>}
      {reply !== null && (
        <div className="mt-2 border-l-2 border-line pl-3">
          <p className="font-semibold">{replyFrom} replied</p>
          <p className="whitespace-pre-line break-words text-ink-700">{replyRemoved ? "Our staff removed this reply after a report." : reply}</p>
        </div>
      )}
    </div>
  );
}
