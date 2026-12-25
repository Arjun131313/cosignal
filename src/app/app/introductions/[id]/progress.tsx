import Link from "next/link";
import type { ChecklistAnswer, IntroductionEventRow, MyIntroductionRow } from "@/lib/database.types";
import { BRAND } from "@/lib/brand";
import { formatDateTime } from "@/lib/format";
import { DILIGENCE } from "@/lib/introductions";
import { STAGES, introEvent } from "@/lib/member-introductions";
import { ActionForm } from "@/components/action-form";
import { Button, Card, SectionTitle, buttonClass } from "@/components/ui";
import { saveChecklistAction, setStageAction } from "../actions";

const ANSWERS: { key: ChecklistAnswer; label: string }[] = [
  { key: "done", label: "Done" },
  { key: "more_wanted", label: "I need more evidence" },
  { key: "skipped", label: "I decided not to" },
];

export function Progress({ i, events, ticks }: { i: MyIntroductionRow; events: IntroductionEventRow[]; ticks: { item: string; answer: ChecklistAnswer }[] }) {
  const both = i.i_agreed && i.they_agreed;
  const hidden = <input type="hidden" name="introductionId" value={i.id} />;
  return (
    <div className="grid gap-5">
      <Card>
        <SectionTitle>Where it has got to</SectionTitle>
        <ActionForm action={setStageAction} label="Where it has got to">
          {hidden}
          <div className="flex flex-wrap gap-2">
            {STAGES.map((s) => (
              <Button key={s.key} type="submit" name="stage" value={s.key} variant={i.stage === s.key ? "primary" : "secondary"} aria-pressed={i.stage === s.key}>
                {s.label}
              </Button>
            ))}
          </div>
          <p className="text-sm text-ink-500">Either of you can change this, and you both see it.</p>
        </ActionForm>
      </Card>
      {i.side === "investor" && (
        <Card>
          <SectionTitle>Your own checklist</SectionTitle>
          <ActionForm action={saveChecklistAction} label="Your own checklist" keepValues>
            {hidden}
            {DILIGENCE.map((d) => (
              <label key={d.key} className="grid gap-1.5 text-sm sm:grid-cols-[1fr_14rem] sm:items-center sm:gap-4">
                <span>{d.label}</span>
                <select name={d.key} defaultValue={ticks.find((t) => t.item === d.key)?.answer ?? ""} className="control">
                  <option value="">Not yet</option>
                  {ANSWERS.map((a) => (
                    <option key={a.key} value={a.key}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <p className="text-sm text-ink-500">Only you can see this list. It is a reminder, not advice, and it does not cover everything.</p>
            <div>
              <Button type="submit" variant="secondary">
                Save checklist
              </Button>
            </div>
          </ActionForm>
        </Card>
      )}
      <Card>
        <SectionTitle>If you agree terms</SectionTitle>
        <p className="text-sm text-ink-700">
          Agree the terms between yourselves, with your own solicitors. We never set terms and never hold or move money. Then one of you starts a loan record and sends the other the code, and you both confirm each step.
        </p>
        {i.side === "investor" && <p className="mt-2 text-sm text-ink-700">Your capital is at risk and interest is not guaranteed. Take independent legal and financial advice before you agree anything.</p>}
        <Link href={`/app/deals/new?introduction=${i.id}`} className={buttonClass("secondary", "md", "mt-4")}>
          Start a loan record
        </Link>
        <ActionForm action={setStageAction} label={`Agreed outside ${BRAND}`} className="mt-5 border-t border-line pt-5">
          {hidden}
          <p className="text-sm text-ink-700">
            {both
              ? `Both of you say terms were agreed outside ${BRAND}. We have not seen the agreement.`
              : i.they_agreed
                ? `The other side says you have agreed terms outside ${BRAND}. It counts only if you say so too.`
                : i.i_agreed
                  ? "You said you have agreed terms. It counts only when the other side says so too."
                  : "You can both note here that you have agreed terms. It is only a note: it signs nothing and changes nothing between you."}
          </p>
          <div>
            <Button type="submit" name="stage" value={i.i_agreed ? "not_agreed" : "agreed"} variant="secondary">
              {i.i_agreed ? "Take that back" : "We have agreed terms"}
            </Button>
          </div>
        </ActionForm>
      </Card>
      <Card>
        <SectionTitle>History</SectionTitle>
        <ol className="grid gap-2 text-sm" aria-label="History">
          {events.map((e) => (
            <li key={e.id}>
              <span className="font-semibold">{introEvent(e, i.side)}</span> <span className="text-ink-500">{formatDateTime(e.created_at)}</span>
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}
