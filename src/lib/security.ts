import type { LoanCompanyRecord, LoanSecurityRow, SecurityKind } from "./database.types";
import { formatDate } from "./format";

/** What each side says secures the loan, and what the public register shows. Pure, so it can be tested. */

export const SECURITY_LABELS: Record<SecurityKind, { label: string; help: string }> = {
  first_charge: { label: "First charge", help: "Like a mortgage. Normally paid before later charges if the property is sold, but it may not cover the whole loan." },
  second_charge: { label: "Second charge", help: "Normally paid after the first charge, if any money is left." },
  debenture: { label: "Debenture", help: "Usually covers a company's assets in general, which can include property." },
  personal_guarantee: { label: "Personal guarantee", help: "A person promises to pay if the borrower does not." },
  other: { label: "Something else", help: "Use your messages to say what." },
  none: { label: "Nothing secures it", help: "Choose this on its own." },
};
export const SECURITY_KINDS = Object.keys(SECURITY_LABELS) as SecurityKind[];
export const isSecurityKind = (v: unknown): v is SecurityKind => SECURITY_KINDS.includes(v as SecurityKind);

export function describeSecurity(s: Pick<LoanSecurityRow, "kinds" | "charge_on">): string {
  const list = SECURITY_KINDS.filter((k) => s.kinds.includes(k)).map((k, i) => (i ? SECURITY_LABELS[k].label.toLowerCase() : SECURITY_LABELS[k].label));
  return `${list.join(", ")}${s.charge_on ? `; charge or debenture signed ${formatDate(s.charge_on)}` : ""}`;
}

/** The latest line from each side, and whether the two match. Null until both have recorded something. */
export function securityNow(rows: LoanSecurityRow[]) {
  const latest = (party: LoanSecurityRow["party"]) => rows.filter((r) => r.party === party).sort((a, b) => b.id - a.id)[0] ?? null;
  const [operator, investor] = [latest("operator"), latest("investor")];
  const same = operator && investor ? describeSecurity(operator) === describeSecurity(investor) : null;
  return { operator, investor, same };
}

const REGISTER_DAYS = 21;

/** What the register shows about a charge with the date both sides recorded. */
export function registerFinding(r: LoanCompanyRecord): { tone: "found" | "missing" | "waiting"; text: string } {
  const read = r.checked_at.slice(0, 10);
  if (!r.charges_read) return { tone: "waiting", text: "We have not read this company's charges yet. We will the next time the operator runs their company check." };
  if (!r.charge_on) return { tone: "waiting", text: "Once you have both recorded the same date for the charge, we look for one created within a week of it." };
  const changed = r.date_changed ? `One of you has since changed the date. This is for ${formatDate(r.charge_on)}, the last date you both recorded. ` : "";
  if (r.found_created_on) {
    const name = r.lender_named
      ? "A name matching the investor's is on it."
      : "We did not find the investor's name on it. It may be in the name of a company or trustee, or it may be someone else's charge.";
    const state = r.found_status === "outstanding" ? "It is outstanding." : r.found_status === "part-satisfied" ? "It is partly satisfied." : "It is marked as satisfied, which means paid off or released.";
    return { tone: "found", text: `${changed}A charge created on ${formatDate(r.found_created_on)} is on the register${r.found_delivered_on ? `, delivered on ${formatDate(r.found_delivered_on)}` : ""}. ${state} ${name} We have not checked whether it is for this loan, what property it covers or where it ranks.` };
  }
  const lastDay = new Date(Date.parse(r.charge_on) + REGISTER_DAYS * 86_400_000).toISOString().slice(0, 10);
  if (read <= lastDay) {
    return { tone: "waiting", text: `${changed}We found no charge from around that date when we read the register on ${formatDate(read)}. A company charge normally has to be registered within 21 days, so by ${formatDate(lastDay)}.` };
  }
  return { tone: "missing", text: `${changed}We found no charge from around that date on this company's record when we read it on ${formatDate(read)}, and the usual 21 days to register one had passed. It may be on another company, given by a person, under a different date, or not showing yet. Ask the other side, and get independent legal advice.` };
}
