import type { MonthlyFacts } from "@/lib/database.types";
import { formatDate } from "@/lib/format";
import { factLines, standing, type FactLine } from "@/lib/monthly-update";
import { cx } from "./ui";

function Lines({ lines }: { lines: FactLine[] }) {
  return (
    <ul className="mt-1 grid gap-1">
      {lines.map((l) => (
        <li key={l.text} className={cx("break-words", l.warn ? "font-medium text-amber-700" : "text-ink-700")}>
          {l.text}
        </li>
      ))}
    </ul>
  );
}

/** What the loan record said for one month. Nobody typed this for the update. */
export function MonthlyFactsList({ facts, sent }: { facts: MonthlyFacts; sent?: boolean }) {
  return (
    <div className="grid gap-3 rounded-md bg-paper p-3 text-sm" data-testid="monthly-facts">
      <div>
        <p className="font-semibold text-ink-900">On the record that month</p>
        <Lines lines={factLines(facts)} />
      </div>
      <div>
        <p className="font-semibold text-ink-900">{sent ? `Where the loan stood on ${formatDate(facts.as_of)}` : "Where the loan stands today"}</p>
        <Lines lines={standing(facts)} />
      </div>
    </div>
  );
}
