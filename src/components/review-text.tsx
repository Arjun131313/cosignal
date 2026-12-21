/** One review and its reply. The rating always shows, even when staff have removed the wording. */
export function ReviewText({ rating, body, removed, when, reply, replyRemoved, replyFrom }: { rating: number; body: string; removed: boolean; when: string; reply: string | null; replyRemoved: boolean; replyFrom: string }) {
  return (
    <div className="text-sm">
      <p>
        <span className="font-semibold">{rating} out of 5</span> <span className="text-ink-500">{when}</span>
      </p>
      <p className="mt-1 whitespace-pre-line break-words text-ink-700">{removed ? "Our staff removed the wording after a report. The rating stays." : body}</p>
      {reply !== null && (
        <div className="mt-2 border-l-2 border-line pl-3">
          <p className="font-semibold">{replyFrom} replied</p>
          <p className="whitespace-pre-line break-words text-ink-700">{replyRemoved ? "Our staff removed this reply after a report." : reply}</p>
        </div>
      )}
    </div>
  );
}
