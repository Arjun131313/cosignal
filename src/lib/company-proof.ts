import type { OperatorCompanyFactRow } from "./database.types";
import { formatDate } from "./format";

/** What an operator's profile says about their link to a company. Says what was shown, never "verified". */
export function companyFact(f: OperatorCompanyFactRow): { ok: boolean | "warn"; title: string; detail: string; limit: string } {
  const company = f.company_name ? `${f.company_name} (${f.company_number})` : `company ${f.company_number}`;
  if (!f.linked) {
    return {
      ok: "warn",
      title: `Earlier company with insolvency history: ${company}`,
      detail: `The public record showed insolvency history when this operator unlinked the company on ${formatDate(f.unlinked_at)}.`,
      limit: "Insolvency has many causes, and the operator may not have been responsible. Ask them about it.",
    };
  }
  if (!f.proven_at) {
    return {
      ok: false,
      title: `Not shown that this person runs ${f.company_name ?? "the company"}`,
      detail: "Anyone can type a company number. This operator has not yet entered a code posted to the registered office.",
      limit: "Ask them how they are connected to the company, and check its officers at Companies House yourself.",
    };
  }
  return {
    ok: true,
    title: `Received our letter at ${f.company_name ?? "the company"}`,
    detail: `On ${formatDate(f.proven_at)} this operator entered a code we posted to the company's registered office. ${f.director_match ? "A current director has a matching name." : "No current director has a matching name."}`,
    limit: "Shows they could open the company's post at that time. It does not prove their identity, that they own the company or that they may act for it.",
  };
}
