import type { DealParty, IntroductionMessageRow, RoomFileRow } from "@/lib/database.types";
import { formatDateTime } from "@/lib/format";
import { ActionForm } from "@/components/action-form";
import { ReportForm } from "@/components/report-form";
import { Button, cx } from "@/components/ui";
import { reportIntroductionAction, sendIntroductionMessageAction, settleRequestAction } from "../actions";

const KIND: Partial<Record<IntroductionMessageRow["kind"], string>> = {
  question: "Question before answering",
  answer: "Answer",
  file_question: "Question about a paper",
  file_request: "Asked for a paper",
};
const SETTLED = { answered: "Answered", closed: "Closed without an answer", supplied: "The operator says it has been added", not_available: "The operator says it is not available" } as const;

/** The messages, oldest first. Questions can be answered where they stand. */
export function Conversation({ id, messages, side, who, readUpTo, files, open }: { id: string; messages: IntroductionMessageRow[]; side: DealParty; who: string; readUpTo: number; files: Pick<RoomFileRow, "id" | "file_name">[]; open: boolean }) {
  const byId = new Map(messages.map((m) => [m.id, m]));
  const lastRead = messages.findLast((m) => m.sender === side && m.id <= readUpTo)?.id;
  return (
    <ol className="grid gap-3" aria-label="Conversation">
      {messages.map((m) => {
        const own = m.sender === side;
        const to = m.reply_to ? byId.get(m.reply_to) : undefined;
        const file = files.find((f) => f.id === m.file_id);
        const waiting = !m.settled_at && !m.removed_at && (m.kind === "question" || m.kind === "file_question" || m.kind === "file_request");
        return (
          <li key={m.id} id={`message-${m.id}`} className={cx("max-w-[85%]", own && "ml-auto")}>
            <div className={cx("rounded-md px-4 py-2.5 text-sm", own ? "bg-ink-900 text-white" : "border border-line bg-paper text-ink-900")}>
              <p className={cx("text-xs", own ? "text-ink-200" : "text-ink-500")}>
                {own ? "You" : who}, {formatDateTime(m.created_at)}
              </p>
              {KIND[m.kind] && (
                <p className="mt-1 text-xs font-semibold">
                  {KIND[m.kind]}
                  {m.wanted ? `: ${m.wanted.toLowerCase()}` : file ? `: ${file.file_name}` : ""}
                </p>
              )}
              {to && !to.removed_at && <p className={cx("mt-1 line-clamp-2 border-l-2 pl-2 text-xs", own ? "border-ink-300 text-ink-200" : "border-line-strong text-ink-600")}>{to.body}</p>}
              <p className="whitespace-pre-line break-words">{m.removed_at ? "Removed by our staff after a report." : m.body}</p>
            </div>
            {m.settled_as && <p className="mt-1 text-xs text-ink-500">{SETTLED[m.settled_as]}</p>}
            {m.id === lastRead && <p className="mt-1 text-right text-xs text-ink-500">Read</p>}
            {open && !own && !m.removed_at && (waiting || m.kind !== "question") && (
              <details className="fold mt-1 text-xs [&>summary]:font-medium" open={waiting && m.kind === "question"}>
                <summary>{waiting ? "Answer this" : "Reply to this"}</summary>
                <ActionForm action={sendIntroductionMessageAction} label={`Reply to: ${m.body.slice(0, 40)}`} className="mt-2">
                  <input type="hidden" name="introductionId" value={id} />
                  <input type="hidden" name="replyTo" value={m.id} />
                  <textarea name="body" required maxLength={2000} rows={2} aria-label="Your reply" className="control" />
                  <div>
                    <Button type="submit" variant="secondary" size="sm">
                      Send reply
                    </Button>
                  </div>
                </ActionForm>
                {waiting && m.kind === "file_request" && (
                  <ActionForm action={settleRequestAction} label={`What happened to: ${m.wanted}`} className="mt-2">
                    <input type="hidden" name="introductionId" value={id} />
                    <input type="hidden" name="messageId" value={m.id} />
                    <div className="flex flex-wrap gap-2">
                      <Button type="submit" name="as" value="supplied" variant="secondary" size="sm">
                        I have added it
                      </Button>
                      <Button type="submit" name="as" value="not_available" variant="secondary" size="sm">
                        We do not have it
                      </Button>
                    </div>
                  </ActionForm>
                )}
              </details>
            )}
            {!own && !m.removed_at && <ReportForm action={reportIntroductionAction} hidden={{ introductionId: id, messageId: String(m.id) }} what="this message" compact />}
          </li>
        );
      })}
    </ol>
  );
}
