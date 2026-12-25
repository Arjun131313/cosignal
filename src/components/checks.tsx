import { Check, Plus } from "lucide-react";
import { BRAND } from "@/lib/brand";
import { FOUNDING_PLACES } from "@/lib/pricing";
import { cx } from "@/components/ui";

/** Built in the signed-in product. It runs on fictional companies until the site is connected to live Companies House data. */
const OPERATOR_CHECKS = ["Company status", "Current officers", "Insolvency history", "Whether any charges are registered"];
/** Not built. Shown only under a "planned" heading. */
const PLANNED_OPERATOR_CHECKS = ["Identity", "Other directorships", "Project evidence", "Repayment evidence", "References", "Charges compared with recorded loans"];
const INVESTOR_CHECKS = ["Identity", "Email and phone", "Country of residence", "Declared capital", "Proof of funds", "Preferences", "Investor category (self-declared)"];

const PROTECTIONS = [
  "Two-step sign-in for operators and staff",
  "Other members can open a loan record or its messages only if they are on it",
  "An audit log of every significant action that cannot be edited",
  "Reviews only from the other side of a loan both confirmed as repaid",
  "We never hold or move money",
];

const FAQ = [
  {
    q: "Is this live?",
    a: "Partly. You can record loans you have already agreed privately. The marketplace runs in demonstration mode with fictional operators, developments and figures. Introductions and investment are switched off for real users until specialist regulatory advice says how they can be offered lawfully.",
  },
  {
    q: `Does ${BRAND} lend, hold money or set rates?`,
    a: "No. We never hold or move money, and you agree the terms and the rate privately with your own advisers. The rate you agreed is recorded for the two of you and is not shown on a profile, a listing or a shared track record.",
  },
  {
    q: "What stops an operator making up a track record?",
    a: "Figures are split by how we know them. Loans count as confirmed only when the investor confirms them on their own account. Loans where the two sides may be connected go to a staff review, and reviews come only from the other side of a loan both confirmed as repaid. This makes a false record harder, not impossible, and loans an operator leaves out do not appear. Comparing registered charges with recorded loans is planned.",
  },
  {
    q: "Can operators see my financial documents?",
    a: "No. Before any live introduction, proof of funds and identity documents would go to a specialist provider; today those checks are simulated. Operators see only that a check passed, never the documents, balances or account details.",
  },
  {
    q: "Who can invest?",
    a: "Before anything goes live we will take legal advice on who can be shown opportunities, which is likely to involve eligibility checks such as high net worth or sophisticated investor status. Lending to property projects can lose some or all of your money.",
  },
  {
    q: "How much does it cost?",
    a: `Free for capital investors. Operators pay a flat monthly fee from £40 for the first ${FOUNDING_PLACES}. We do not take a share of any loan.`,
  },
];

/** What each check covers, keeping what is built apart from what is planned. */
export function CheckLists() {
  return (
    <div className="grid gap-x-12 gap-y-10 sm:grid-cols-2">
      <CheckList title="Operators, from Companies House" items={OPERATOR_CHECKS} note="Tested with fictional companies so far, not yet connected to live Companies House data. It does not confirm who someone is or how good their projects are." />
      <CheckList title="Operators, planned" items={PLANNED_OPERATOR_CHECKS} planned note="Simulated in the demonstration. We do not do these checks today." />
      <CheckList title="Investors, before any introduction" items={INVESTOR_CHECKS} planned note="Planned, and simulated today. A specialist provider would hold the documents. Operators only ever see that a check passed." />
      <CheckList title="The record itself" items={PROTECTIONS} wide />
    </div>
  );
}

export function Questions() {
  return (
    <div className="divide-y divide-line border-y border-line">
      {FAQ.map((f) => (
        <details key={f.q} className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-medium text-ink-900 [&::-webkit-details-marker]:hidden">
            {f.q}
            <Plus size={20} aria-hidden="true" className="shrink-0 text-ink-500 transition-transform duration-200 group-open:rotate-45" />
          </summary>
          <p className="max-w-2xl pb-5 leading-relaxed text-ink-600">{f.a}</p>
        </details>
      ))}
    </div>
  );
}

function CheckList({ title, items, note, wide, planned }: { title: string; items: string[]; note?: string; wide?: boolean; planned?: boolean }) {
  return (
    <div className="border-t border-ink-900 pt-5">
      <h3 className="font-semibold text-ink-900">{title}</h3>
      <ul className={cx("mt-4 grid gap-x-4 gap-y-2 text-sm text-ink-700", !wide && "grid-cols-2")}>
        {items.map((i) => (
          <li key={i} className="flex gap-2">
            {planned ? (
              <span className="mt-1 h-3 w-3 shrink-0 rounded-full border border-dashed border-ink-400" aria-hidden="true" />
            ) : (
              <Check size={15} className="mt-0.5 shrink-0 text-ink-500" aria-hidden="true" />
            )}
            {i}
          </li>
        ))}
      </ul>
      {note && <p className="mt-4 text-sm leading-relaxed text-ink-600">{note}</p>}
    </div>
  );
}
