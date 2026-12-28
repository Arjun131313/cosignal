import { Check } from "lucide-react";
import { EXAMPLE_LOANS, EXAMPLE_OPERATOR, type ExampleLoan } from "@/lib/demo-data";
import { formatDate, formatPounds } from "@/lib/format";
import { cx } from "@/components/ui";

const loan = (ref: string) => EXAMPLE_LOANS.find((l) => l.ref === ref)!;

/** Three loans from one made-up record: the good one, the late one, and the one nobody else has backed up. `show` is written out in full so Tailwind can find it. */
const EXAMPLES = [
  {
    key: "ontime",
    tab: "On time",
    loan: loan("L12"),
    end: "On time",
    says: "Both people say it came back on time.",
    show: "group-has-[input[value=ontime]:checked]/rec:block",
  },
  {
    key: "late",
    tab: "Late",
    loan: loan("L11"),
    end: "A month late",
    says: "Both people say it was a month late. The operator cannot take that off the record.",
    show: "group-has-[input[value=late]:checked]/rec:block",
  },
  {
    key: "unconfirmed",
    tab: "Unconfirmed",
    loan: loan("L09"),
    end: "On time",
    says: "Only the operator says so. It stays marked as self-reported until the lender agrees.",
    show: "group-has-[input[value=unconfirmed]:checked]/rec:block",
  },
] as const;

/** One person's answer. Green only when both have confirmed, grey when one person has said it alone, and an empty ring for no answer. */
function Mark({ from, on, both }: { from: "operator" | "investor"; on: boolean; both: boolean }) {
  return (
    <span aria-hidden="true" className={cx("grid size-8 shrink-0 place-items-center rounded-full sm:size-10", on ? cx("text-white", from === "operator" ? "tick-left" : "tick-right", both ? "bg-signal-600" : "bg-ink-500") : "border-2 border-dashed border-ink-300")}>
      {on && <Check size={20} strokeWidth={2.75} />}
    </span>
  );
}

function Loan({ loan: l, end, says }: { loan: ExampleLoan; end: string; says: string }) {
  const both = l.basis !== "self_reported";
  const rows = [
    ["Loan agreed", formatPounds(l.amountPounds)],
    ["Money sent", formatDate(l.started)],
    ["Due back", formatDate(l.due)],
    ["Paid back in full", end],
  ];
  return (
    <>
      <h3 className="text-center font-display text-xl text-ink-900 sm:text-2xl">{l.project}</h3>
      <ul className="mt-4 divide-y divide-line border-y border-line lg:-mx-10">
        {rows.map(([t, d], i) => (
          <li key={t} style={{ "--i": i } as React.CSSProperties} className="flex items-center gap-3 py-3 lg:px-4 lg:py-4">
            <Mark from="operator" on both={both} />
            <span className="flex min-w-0 flex-1 flex-col text-center">
              <span className="text-sm text-ink-600">{t}</span>
              <span className={cx("num font-display text-lg leading-tight sm:text-xl", d.includes("late") ? "text-amber-700" : "text-ink-900")}>{d}</span>
            </span>
            <Mark from="investor" on={both} both={both} />
            <span className="sr-only">{both ? "Confirmed by both" : "Only the operator says so"}</span>
          </li>
        ))}
      </ul>
      <p className="mx-auto mt-5 max-w-[26rem] text-center text-lg leading-snug text-ink-900 sm:min-h-[3.1rem]">{says}</p>
    </>
  );
}

function Door({ file, who, does, className }: { file: string; who: string; does: string; className?: string }) {
  return (
    <div className={className}>
      {/* eslint-disable-next-line @next/next/no-img-element -- already cut to the size it is shown at */}
      <img src={`/photos/${file}.webp`} alt="" width={440} height={773} loading="lazy" decoding="async" className="aspect-[4/5] w-full rounded-2xl bg-paper-2 object-cover object-[50%_85%] lg:aspect-auto lg:h-[31rem]" />
      <p className="mt-3 font-display text-lg leading-tight text-ink-900">{who}</p>
      <p className="text-sm text-ink-600">{does}</p>
    </div>
  );
}

/** One loan kept by the two people in it, each line running from one front door to the other. Radio buttons choose the loan, so it works before any script has loaded. */
export function SharedRecord() {
  return (
    <figure className="group/rec mt-9 lg:mt-12">
      <div className="grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-[17rem_1fr_17rem] lg:gap-x-10">
        <Door file="door-blue-tall" who="The operator" does="Borrowed the money" />
        <div className="order-last col-span-2 lg:order-none lg:col-span-1">
          <fieldset className="mx-auto mb-7 flex max-w-md rounded-xl bg-ink-100 p-1">
            <legend className="sr-only">Choose an example loan</legend>
            {EXAMPLES.map((e, i) => (
              <label key={e.key} className="flex h-11 flex-1 cursor-pointer items-center justify-center rounded-lg px-2 text-[0.9375rem] font-semibold text-ink-600 transition-colors hover:text-ink-900 has-checked:bg-white has-checked:text-ink-900 has-checked:shadow-[var(--shadow-window)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-teal-600">
                <input type="radio" name="example-loan" value={e.key} defaultChecked={i === 0} className="sr-only" />
                {e.tab}
              </label>
            ))}
          </fieldset>
          {EXAMPLES.map((e) => (
            <div key={e.key} data-testid={`loan-${e.key}`} className={cx("hidden", e.show)}>
              <Loan loan={e.loan} end={e.end} says={e.says} />
            </div>
          ))}
        </div>
        <Door file="door-yellow-tall" who="The investor" does="Lent the money" className="lg:text-right" />
      </div>
      <figcaption className="mt-7 text-sm text-ink-600 lg:text-center">
        Made-up loans to {EXAMPLE_OPERATOR.name}, a fictional company. Each tick is one person confirming that step. We do not check loan documents yet.
      </figcaption>
    </figure>
  );
}
