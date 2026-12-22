"use client";

import Link from "next/link";
import { useState } from "react";
import { EXAMPLE_LOANS, type Basis, type ExampleLoan } from "@/lib/demo-data";
import { DEVELOPMENTS, INVESTOR_LOANS, compactPounds, operatorBySlug, securityShort } from "@/lib/marketplace";
import type { Evidence } from "@/lib/marketplace/types";
import { formatDate, formatPounds } from "@/lib/format";
import { TwoKeys } from "@/components/two-keys";
import { Button, buttonClass, cx } from "@/components/ui";
import { Avatar, EVIDENCE } from "./primitives";

/**
 * The homepage centrepiece: one fictional operator's loan record, working.
 * Pick a loan to see how each step is known, then turn the investor's key on
 * the running one. Every line comes from the shared loan book.
 */

const SHOWN = ["L20", "L16", "L12", "L11", "L10", "L09"];
/** Left out on phones to keep the page short. The late loan and the self-reported one always stay. */
const WIDE_ONLY = ["L12", "L10"];
const EVIDENCE_OF: Record<Basis, Evidence> = { self_reported: "self", both: "both", verified: "verified" };
const SHORT: Record<Evidence, string> = { self: "Self-reported", both: "Confirmed by both", verified: "Independently verified" };

type Step = { label: string; note?: string; op: boolean; inv: boolean; tone?: string };

function outcome(l: ExampleLoan): { text: string; tone: string } {
  switch (l.outcome) {
    case "repaid_on_time":
      return { text: "Repaid on time", tone: "text-ink-900" };
    case "repaid_late":
      return { text: `Repaid ${l.monthsLate ?? 1} month${(l.monthsLate ?? 1) === 1 ? "" : "s"} late`, tone: "text-amber-700 font-medium" };
    case "outstanding":
      return { text: "Running", tone: "text-ink-600" };
    case "overdue":
      return { text: "Overdue", tone: "text-rust-700 font-medium" };
    case "defaulted":
      return { text: "Defaulted", tone: "text-rust-700 font-medium" };
    default:
      return { text: "Repaid", tone: "text-ink-900" };
  }
}

function month(iso: string) {
  return new Date(`${iso}T12:00:00Z`).toLocaleString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });
}

/** The running loan is the same one as L-1042 on the demonstration dashboards. */
const RUNNING = INVESTOR_LOANS.find((l) => l.id === "L-1042")!;

function steps(l: ExampleLoan, turned: boolean): Step[] {
  if (l.outcome === "outstanding") return RUNNING.milestones.slice(0, 4).map((m) => ({ label: m.label, op: m.op, inv: m.inv || (m.op && turned) }));
  const inv = l.basis !== "self_reported";
  const o = outcome(l);
  return [
    { label: "Funds sent independently", note: formatDate(l.started), op: true, inv },
    { label: "Works complete", op: true, inv },
    { label: "Capital repaid", note: o.text, op: true, inv, tone: o.tone },
  ];
}

export function RecordWindow() {
  const operator = operatorBySlug("fernhollow")!;
  const loans = SHOWN.map((r) => EXAMPLE_LOANS.find((l) => l.ref === r)!);
  const open = DEVELOPMENTS.find((d) => d.operatorSlug === "fernhollow" && d.status === "Seeking capital")!;
  const [ref, setRef] = useState(SHOWN[0]);
  const [turned, setTurned] = useState(false);
  const loan = loans.find((l) => l.ref === ref)!;
  const evidence = EVIDENCE_OF[loan.basis];
  const running = loan.outcome === "outstanding";
  const list = steps(loan, turned);

  return (
    <figure className="min-w-0 overflow-hidden rounded-xl bg-white text-ink-900 shadow-[var(--shadow-window)]">
      <div data-testid="hero-operator-card" className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-line px-4 py-3.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar operator={operator} size={36} />
          <div className="min-w-0">
            <p className="font-semibold leading-tight">{operator.company}</p>
            <p className="text-[0.8125rem] text-ink-600">
              Fictional company {operator.companyNumber}, {operator.base.town}
            </p>
          </div>
        </div>
        <p className="num text-sm text-ink-700">
          <b className="font-semibold text-ink-900">
            {operator.repaidOnTime} of {operator.loansDue}
          </b>{" "}
          due loans repaid on time, confirmed by both sides
        </p>
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <table className="h-fit w-full text-sm">
          <caption className="sr-only">Some of the {EXAMPLE_LOANS.length} loans on this fictional operator&rsquo;s record. Choose one to see its steps.</caption>
          <thead>
            <tr className="border-b border-line text-left text-xs text-ink-600">
              <th scope="col" className="py-2.5 pl-4 pr-3 font-medium sm:pl-5">
                Loan
              </th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">
                Amount
              </th>
              <th scope="col" className="hidden px-3 py-2.5 font-medium sm:table-cell">
                Due
              </th>
              <th scope="col" className="px-3 py-2.5 font-medium max-sm:pr-4">
                Outcome
              </th>
              <th scope="col" className="hidden px-4 py-2.5 font-medium sm:table-cell">
                How we know
              </th>
            </tr>
          </thead>
          <tbody>
            {loans.map((l) => {
              const o = outcome(l);
              const e = EVIDENCE_OF[l.basis];
              const on = l.ref === ref;
              const how = (
                <>
                  <span className={cx("h-2 w-2 shrink-0 rounded-full", EVIDENCE[e].dot)} aria-hidden="true" />
                  {SHORT[e]}
                </>
              );
              return (
                <tr key={l.ref} onClick={() => setRef(l.ref)} className={cx("cursor-pointer border-b border-line/70 transition-colors last:border-b-0", WIDE_ONLY.includes(l.ref) && "max-sm:hidden", on ? "bg-brick-50" : "hover:bg-paper")}>
                  <td className="py-2.5 pl-4 pr-3 align-top sm:py-3 sm:pl-5">
                    <button type="button" aria-pressed={on} onClick={() => setRef(l.ref)} className="text-left font-medium leading-snug">
                      {l.project}
                    </button>
                    <span className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-600 sm:hidden">{how}</span>
                  </td>
                  <td className="num whitespace-nowrap px-3 py-2.5 text-right align-top sm:py-3">{compactPounds(l.amountPounds)}</td>
                  <td className="num hidden whitespace-nowrap px-3 py-3 align-top text-ink-600 sm:table-cell">{month(l.due)}</td>
                  <td className={cx("px-3 py-2.5 align-top max-sm:pr-4 sm:whitespace-nowrap sm:py-3", o.tone)}>
                    {o.text}
                    {e === "self" && <span className="block text-xs font-normal text-ink-600">operator says</span>}
                  </td>
                  <td className="hidden px-4 py-3 align-top sm:table-cell">
                    <span className="flex items-center gap-2 whitespace-nowrap">{how}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="flex flex-col border-t border-line bg-paper p-4 sm:p-5 lg:border-l lg:border-t-0" data-testid="record-detail">
          <p className="font-semibold leading-snug">{loan.project}</p>
          <p className="num mt-0.5 text-[0.8125rem] text-ink-600">
            {formatPounds(loan.amountPounds)}, due {formatDate(loan.due)}
          </p>
          <ol className="mt-4 space-y-2.5 text-sm">
            {list.map((s) => (
              <li key={s.label} className="flex items-center gap-3">
                <TwoKeys op={s.op} inv={s.inv} verified={evidence === "verified"} />
                <span className="flex-1">{s.label}</span>
                <span className={cx("text-right text-xs", s.tone ?? "text-ink-600")}>{s.note ?? (s.op && s.inv ? "Both" : s.op ? "Operator only" : "Not yet")}</span>
              </li>
            ))}
          </ol>

          <div className="mt-5 flex-1 rounded-lg border border-line bg-white p-4">
            {running ? (
              <>
                <div className="flex items-center justify-between gap-4">
                  <TwoKeys op inv={turned} size="lg" />
                  <span className="text-right text-xs leading-relaxed text-ink-600">
                    Operator: confirmed
                    <br />
                    Investor: {turned ? "confirmed" : "waiting"}
                  </span>
                </div>
                <p role="status" className={cx("mt-3 text-sm font-semibold", turned ? "text-signal-700" : "text-amber-700")}>
                  {turned ? "Works started: confirmed by both sides" : "Works started: one key turned"}
                </p>
                <p className="mt-1 text-[0.8125rem] leading-relaxed text-ink-600">
                  {turned ? "Now it counts. Neither side can quietly take it back." : "The operator says work has begun. It counts only when the investor agrees."}
                </p>
                <div className="mt-3">
                  {turned ? (
                    <Button variant="secondary" size="sm" onClick={() => setTurned(false)}>
                      Start again
                    </Button>
                  ) : (
                    <Button size="sm" onClick={() => setTurned(true)}>
                      Confirm as the investor
                    </Button>
                  )}
                </div>
              </>
            ) : (
              <>
                <p className="flex items-center gap-2 text-sm font-semibold">
                  <span className={cx("h-2 w-2 rounded-full", EVIDENCE[evidence].dot)} aria-hidden="true" />
                  {SHORT[evidence]}
                </p>
                <p className="mt-1 text-[0.8125rem] leading-relaxed text-ink-600">{EVIDENCE[evidence].explain}</p>
                <button type="button" onClick={() => setRef(SHOWN[0])} className={buttonClass("secondary", "sm", "mt-3")}>
                  Try the running loan
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1.5 border-t border-line px-4 py-3 text-[0.8125rem] text-ink-600 sm:px-5">
        <span>
          Showing <span className="sm:hidden">{SHOWN.length - WIDE_ONLY.length}</span>
          <span className="max-sm:hidden">{SHOWN.length}</span> of {EXAMPLE_LOANS.length} loans. <span>The late one stays on the record for good.</span>
        </span>
        <Link href={`/marketplace/developments/${open.slug}`} className="font-medium text-ink-900 underline decoration-ink-300 underline-offset-4 hover:decoration-ink-900">
          Fictional listing seeking {compactPounds(open.fundingRequired)}, <span data-testid="hero-security">{securityShort(open.security)}</span>
        </Link>
        <span className="w-full text-xs">Demonstration only. Lending to property projects puts your capital at risk.</span>
      </figcaption>
    </figure>
  );
}
