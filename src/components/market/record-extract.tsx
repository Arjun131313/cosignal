import Link from "next/link";
import { EXAMPLE_LOANS, type Basis, type ExampleLoan } from "@/lib/demo-data";
import { DEVELOPMENTS, compactPounds, operatorBySlug, securityShort } from "@/lib/marketplace";
import type { Evidence } from "@/lib/marketplace/types";
import { cx } from "@/components/ui";
import { EVIDENCE } from "@/components/market/primitives";

/**
 * The homepage centrepiece: an extract of one fictional operator's loan
 * record, laid out like a register entry. It is the product in one picture:
 * each line says what happened and how we know, including the late one.
 */

const SHOWN = ["L09", "L10", "L11", "L12", "L16", "L19"];

const SHORT: Record<Basis, string> = { self_reported: "Self-reported", both: "Confirmed by both", verified: "Independently verified" };

const EVIDENCE_OF: Record<Basis, Evidence> = { self_reported: "self", both: "both", verified: "verified" };


function outcome(l: ExampleLoan): { text: string; tone: string } {
  switch (l.outcome) {
    case "repaid_on_time":
      return { text: "Repaid on time", tone: "text-ink-900" };
    case "repaid_late":
      return { text: `Repaid ${l.monthsLate ?? 1} month${(l.monthsLate ?? 1) === 1 ? "" : "s"} late`, tone: "text-amber-700 font-semibold" };
    case "outstanding":
      return { text: "Running", tone: "text-ink-600" };
    case "overdue":
      return { text: "Overdue", tone: "text-rust-700 font-semibold" };
    case "defaulted":
      return { text: "Defaulted", tone: "text-rust-700 font-semibold" };
    default:
      return { text: "Repaid", tone: "text-ink-900" };
  }
}

function month(iso: string) {
  return new Date(`${iso}T12:00:00Z`).toLocaleString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });
}

export function RecordExtract() {
  const operator = operatorBySlug("fernhollow")!;
  const loans = EXAMPLE_LOANS.filter((l) => SHOWN.includes(l.ref));
  const open = DEVELOPMENTS.find((d) => d.operatorSlug === "fernhollow" && d.status === "Seeking capital")!;
  return (
    <figure className="min-w-0 border border-ink-900 bg-white text-ink-900">
      <div data-testid="hero-operator-card" className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-ink-900 px-5 py-4">
        <div className="min-w-0">
          <p className="font-display text-xl">{operator.company}</p>
          <p className="text-sm text-ink-600">
            Company {operator.companyNumber}, {operator.base.town}. Fictional.
          </p>
        </div>
        <p className="num text-sm">
          <b className="text-base">
            {operator.repaidOnTime} of {operator.loansDue}
          </b>{" "}
          due loans repaid on time, confirmed by both sides
        </p>
      </div>

      <div className="relative overflow-x-auto" role="region" aria-label="Extract of the loan record" tabIndex={0}>
        <table className="w-full min-w-[38rem] text-sm">
          <caption className="sr-only">Six of {EXAMPLE_LOANS.length} loans on this fictional operator&rsquo;s record</caption>
          <thead>
            <tr className="text-left text-xs text-ink-600">
              <th scope="col" className="px-5 pb-2 pt-3 font-medium">
                Project
              </th>
              <th scope="col" className="px-3 pb-2 pt-3 text-right font-medium">
                Loan
              </th>
              <th scope="col" className="px-3 pb-2 pt-3 font-medium">
                Due
              </th>
              <th scope="col" className="px-3 pb-2 pt-3 font-medium">
                Outcome
              </th>
              <th scope="col" className="px-5 pb-2 pt-3 font-medium">
                How we know
              </th>
            </tr>
          </thead>
          <tbody>
            {loans.map((l) => {
              const o = outcome(l);
              const e = EVIDENCE_OF[l.basis];
              return (
                <tr key={l.ref} className="border-t border-line align-top">
                  <td className="min-w-[11rem] px-5 py-2.5">{l.project}</td>
                  <td className="num whitespace-nowrap px-3 py-2.5 text-right">{compactPounds(l.amountPounds)}</td>
                  <td className="num whitespace-nowrap px-3 py-2.5 text-ink-600">{month(l.due)}</td>
                  <td className={cx("whitespace-nowrap px-3 py-2.5", o.tone)}>
                    {o.text}
                    {l.basis === "self_reported" && <span className="font-normal text-ink-500"> (operator says)</span>}
                  </td>
                  <td className="whitespace-nowrap px-5 py-2.5">
                    <span className="inline-flex items-center gap-2">
                      <span className={cx("h-2.5 w-2.5 rounded-full", EVIDENCE[e].dot)} aria-hidden="true" />
                      {SHORT[l.basis]}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-t border-ink-900 bg-paper px-5 py-3 text-sm">
        <span className="text-ink-700">
          Showing 6 of {EXAMPLE_LOANS.length} loans. The late one stays on the record for good.
        </span>
        <Link href={`/marketplace/developments/${open.slug}`} className="font-semibold underline underline-offset-4">
          Fictional listing seeking {compactPounds(open.fundingRequired)}, <span data-testid="hero-security">{securityShort(open.security)}</span>
        </Link>
        <span className="w-full text-xs text-ink-600">Demonstration only. Lending to property projects puts your capital at risk.</span>
      </figcaption>
    </figure>
  );
}
