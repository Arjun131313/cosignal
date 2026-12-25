import type { DealParty, FileReviewState, RoomFileRow } from "@/lib/database.types";
import { formatDate, formatDateTime } from "@/lib/format";
import { FILE_KINDS, REVIEW_STATE, formatSize, missingPapers, paperDetails, paperStatus } from "@/lib/member-introductions";
import { ActionForm } from "@/components/action-form";
import { TonePill } from "@/components/deal-ui";
import { Button, Card, SectionTitle } from "@/components/ui";
import { fileAccessAction, markPaperAction, sendIntroductionMessageAction } from "../actions";

function Paper({ id, f, side, today }: { id: string; f: RoomFileRow; side: DealParty; today: string }) {
  const investor = side === "investor";
  const status = paperStatus(f, side, today);
  const canOpen = !investor || f.open_to_investor;
  return (
    <li className="grid gap-2 py-4 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 break-words">
          {/* Plain links: each opening is logged, so it must never be fetched ahead of a click. */}
          {canOpen ? (
            <a href={`/app/files/${f.id}`} className="font-semibold underline underline-offset-4">
              {f.file_name}
            </a>
          ) : (
            <span className="font-semibold">{f.file_name}</span>
          )}
          {canOpen && (
            <>
              {" "}
              <a href={`/app/files/${f.id}?read=1`} target="_blank" rel="noreferrer" className="text-ink-600 underline underline-offset-4">
                Read here<span className="sr-only">: {f.file_name}, in a new tab</span>
              </a>
            </>
          )}
          <p className="mt-0.5 text-ink-500">
            {f.kind}, {formatSize(f.size_bytes)}
            {paperDetails(f)}. Added {formatDate(f.added_at)}.
          </p>
          <p className="text-ink-500">{f.last_opened_at ? `Last opened by ${investor ? "you" : "the investor"} ${formatDateTime(f.last_opened_at)}${f.times_opened > 1 ? `, ${f.times_opened} times in all` : ""}.` : ""}</p>
        </div>
        <TonePill tone={status.tone}>{status.label}</TonePill>
      </div>
      {investor ? (
        <details className="fold">
          <summary>
            Mark it or ask about it<span className="sr-only">: {f.file_name}</span>
          </summary>
          <div className="mt-3 grid gap-5 sm:grid-cols-2">
            {f.last_opened_at ? (
              <ActionForm action={markPaperAction} label={`How far I got with ${f.file_name}`} keepValues>
                <input type="hidden" name="introductionId" value={id} />
                <input type="hidden" name="fileId" value={f.id} />
                <label className="grid gap-1.5 font-semibold">
                  How far I got
                  <select name="state" defaultValue={f.my_state ?? ""} className="control">
                    <option value="">Not marked</option>
                    {(Object.keys(REVIEW_STATE) as FileReviewState[]).map((k) => (
                      <option key={k} value={k}>
                        {REVIEW_STATE[k].explain}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1.5 font-semibold">
                  My note
                  <textarea name="note" defaultValue={f.my_note ?? ""} maxLength={1000} rows={2} className="control" />
                </label>
                <p className="text-ink-500">Only you see this. It is your own record, not a check by us.</p>
                <div>
                  <Button type="submit" variant="secondary" size="sm">
                    Save
                  </Button>
                </div>
              </ActionForm>
            ) : (
              <p className="text-ink-600">Once you have opened it, you can mark how far you got with it.</p>
            )}
            <ActionForm action={sendIntroductionMessageAction} label={`Ask about ${f.file_name}`}>
              <input type="hidden" name="introductionId" value={id} />
              <input type="hidden" name="fileId" value={f.id} />
              <label className="grid gap-1.5 font-semibold">
                {f.open_to_investor ? "Ask the operator about it" : "Ask the operator to open it"}
                <textarea name="body" required maxLength={2000} rows={2} className="control" />
              </label>
              <div>
                <Button type="submit" variant="secondary" size="sm">
                  Send question
                </Button>
              </div>
            </ActionForm>
          </div>
        </details>
      ) : (
        <ActionForm action={fileAccessAction} label={`Who can open ${f.file_name}`}>
          <input type="hidden" name="introductionId" value={id} />
          <input type="hidden" name="fileId" value={f.id} />
          <div>
            <Button type="submit" name="allowed" value={f.open_to_investor ? "no" : "yes"} variant="secondary" size="sm">
              {f.open_to_investor ? "Close it to this investor" : "Let this investor open it"}
              <span className="sr-only">: {f.file_name}</span>
            </Button>
          </div>
        </ActionForm>
      )}
    </li>
  );
}

/** The document room. Opening, reading and reviewing are three different things here. */
export function Papers({ id, files, side, live }: { id: string; files: RoomFileRow[]; side: DealParty; live: boolean }) {
  const investor = side === "investor";
  const today = new Date().toISOString().slice(0, 10);
  const current = files.filter((f) => !f.replaced);
  const older = files.filter((f) => f.replaced);
  const gaps = missingPapers(files);
  return (
    <div className="grid gap-5">
      <Card>
        <SectionTitle>Document room</SectionTitle>
        <p className="mb-2 text-sm text-ink-700">
          {investor
            ? "These papers come from the operator, and so does who produced each one and when. We have not checked that they are accurate. The operator can see when you open each one, but never what you mark."
            : "You can see when the investor opens each one. Closing a paper stops it being opened again, but not a copy they already saved. To add or delete a file, take the listing down to edit; staff check it again."}
        </p>
        {current.length ? (
          <ul className="divide-y divide-line" aria-label="Files">
            {current.map((f) => (
              <Paper key={f.id} id={id} f={f} side={side} today={today} />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-500">{live ? "No files in this room." : "No files to show. If the listing is being edited or checked, the room opens again once it is back."}</p>
        )}
        {older.length > 0 && (
          <details className="fold mt-3 text-sm">
            <summary>Older versions ({older.length})</summary>
            <ul className="divide-y divide-line" aria-label="Older versions">
              {older.map((f) => (
                <Paper key={f.id} id={id} f={f} side={side} today={today} />
              ))}
            </ul>
          </details>
        )}
        {(current.length > 0 || live) && gaps.length > 0 && (
          <p className="mt-4 border-t border-line pt-4 text-sm text-ink-700">
            <span className="font-semibold">Not in this room:</span> {gaps.join(", ").toLowerCase()}. {investor ? "A gap may have a good reason. Ask before you decide anything." : "Investors often ask for these."}
          </p>
        )}
      </Card>
      {investor && (
        <Card>
          <SectionTitle>Ask for a paper</SectionTitle>
          <ActionForm action={sendIntroductionMessageAction} label="Ask for a paper" className="max-w-xl">
            <input type="hidden" name="introductionId" value={id} />
            <label className="grid gap-1.5 text-sm font-semibold">
              What you would like to read
              <select name="wanted" className="control">
                {FILE_KINDS.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
            <label className="grid gap-1.5 text-sm font-semibold">
              Anything to add
              <textarea name="body" required maxLength={2000} rows={2} className="control" defaultValue="Could you add this to the document room, please?" />
            </label>
            <div>
              <Button type="submit" variant="secondary">
                Ask for it
              </Button>
            </div>
          </ActionForm>
        </Card>
      )}
    </div>
  );
}
