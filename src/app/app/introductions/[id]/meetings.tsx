import type { DealParty, MeetingRow } from "@/lib/database.types";
import { formatDateTime } from "@/lib/format";
import { MEETING_KIND, meetingStatus } from "@/lib/member-introductions";
import { ActionForm } from "@/components/action-form";
import { Button, Card, SectionTitle } from "@/components/ui";
import { answerMeetingAction, proposeMeetingAction } from "../actions";

export function Meetings({ id, meetings, side }: { id: string; meetings: MeetingRow[]; side: DealParty }) {
  const now = new Date();
  return (
    <div className="grid gap-5">
      <Card>
        <SectionTitle>Calls, meetings and viewings</SectionTitle>
        {meetings.length ? (
          <ul className="divide-y divide-line" aria-label="Meetings">
            {meetings.map((m) => {
              const ahead = new Date(m.starts_at) > now;
              const mine = m.proposed_by === side;
              const buttons = !ahead
                ? []
                : m.status === "proposed" && !mine
                  ? ([["accept", "Agree to this time"], ["decline", "Decline"]] as const)
                  : m.status === "accepted" || (m.status === "proposed" && mine)
                    ? ([["cancel", "Cancel it"]] as const)
                    : [];
              return (
                <li key={m.id} className="grid gap-2 py-4 text-sm">
                  <p>
                    <span className="font-semibold">{MEETING_KIND[m.kind]}</span>, {formatDateTime(m.starts_at)} UK time, {m.minutes} minutes
                  </p>
                  {(m.place || m.note) && <p className="break-words text-ink-700">{[m.place, m.note].filter(Boolean).join(". ")}</p>}
                  <p className="text-ink-500">{meetingStatus(m, side, now)}</p>
                  {ahead && m.status === "accepted" && (
                    <p>
                      <a href={`/app/introductions/${id}/calendar.ics?meeting=${m.id}`} className="font-semibold underline underline-offset-2">
                        Add to your calendar
                      </a>
                    </p>
                  )}
                  {buttons.length > 0 && (
                    <ActionForm action={answerMeetingAction} label={`${MEETING_KIND[m.kind]}, ${formatDateTime(m.starts_at)}`}>
                      <input type="hidden" name="introductionId" value={id} />
                      <input type="hidden" name="meetingId" value={m.id} />
                      <div className="flex flex-wrap gap-2">
                        {buttons.map(([value, label]) => (
                          <Button key={value} type="submit" name="answer" value={value} variant={value === "accept" ? "primary" : "secondary"} size="sm">
                            {label}
                          </Button>
                        ))}
                      </div>
                    </ActionForm>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-ink-500">Nothing arranged yet.</p>
        )}
      </Card>
      <Card>
        <SectionTitle>Suggest a time</SectionTitle>
        <ActionForm action={proposeMeetingAction} label="Suggest a time" className="max-w-xl">
          <input type="hidden" name="introductionId" value={id} />
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1.5 text-sm font-semibold">
              What
              <select name="kind" className="control">
                {(Object.keys(MEETING_KIND) as MeetingRow["kind"][]).map((k) => (
                  <option key={k} value={k}>
                    {MEETING_KIND[k]}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1.5 text-sm font-semibold">
              When (UK time)
              <input type="datetime-local" name="startsAt" required className="control" />
            </label>
            <label className="grid gap-1.5 text-sm font-semibold">
              How long
              <select name="minutes" defaultValue="30" className="control">
                {[15, 30, 45, 60, 90, 120, 240].map((n) => (
                  <option key={n} value={n}>
                    {n} minutes
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1.5 text-sm font-semibold">
              Where, or who calls whom
              <input name="place" maxLength={200} className="control" />
            </label>
          </div>
          <label className="grid gap-1.5 text-sm font-semibold">
            Note
            <textarea name="note" maxLength={500} rows={2} className="control" />
          </label>
          <p className="text-sm text-ink-500">Both of you see it here. We do not send calendar invitations. Once you both agree a time, you can add it to your own calendar from here. Meet somewhere public the first time, and tell somebody where you are going.</p>
          <div>
            <Button type="submit" variant="secondary">
              Suggest this time
            </Button>
          </div>
        </ActionForm>
      </Card>
    </div>
  );
}
