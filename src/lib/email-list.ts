import { BRAND } from "./brand";

/** Who joins from which page. "lender" is the database's word for an investor. */
export type ListSide = "lender" | "operator";

/** Bump when CONSENT_WORDING or listNotice() changes, so we know what each person agreed to. */
export const LIST_CONSENT_VERSION = "2026-12-27-4";

export const CONSENT_WORDING = `Email me news about ${BRAND}, at most once a month. I can stop at any time.`;

/** The person or company answerable for the list, by law named to everybody who joins it. */
export type ListOwner = { name: string; contact: string };

/** Everything a visitor must be told before giving us an address (UK GDPR, article 13). */
export function listNotice({ name, contact }: ListOwner): { t: string; d: string }[] {
  return [
    { t: "Who has it", d: `${name} runs ${BRAND} and decides how your address is used. Write to ${contact} about anything here.` },
    { t: "What we keep", d: "Your email address, whether you joined as an investor or an operator, when you agreed and the wording you agreed to." },
    { t: "What for", d: `To email you about ${BRAND}, because you said yes. We do not sell it, use it to target adverts or send you loans to invest in.` },
    { t: "Who else handles it", d: "Supabase stores it for us in London. Netlify runs this website, and Resend sends the emails and keeps a record of them in the United States for 30 days. Netlify is based there too. Both say they are certified under the UK Extension to the EU-US Data Privacy Framework, which UK rules let us rely on when sending personal information there. If Supabase needs to handle it outside the UK, our contract with them includes the UK's approved terms for that. Write to us for a copy of those terms, or for where to check the certifications." },
    { t: "How long", d: "Up to 12 months from the day you join, or until you ask us to delete it. We also keep a scrambled form of the address for up to 30 days, to limit how many emails anybody can have sent to you." },
    { t: "Your choices", d: `You are on the list as soon as you press the button, and our first email has a link to leave. Stop at any time with the link in each email or by writing to us. You can also ask for a copy, a correction or for us to limit how we use it. If you are unhappy with our answer, complain to the Information Commission (the ICO) at ico.org.uk/make-a-complaint.` },
  ];
}

export type ListRow = { email: string; side: ListSide; agreed_at: string; wording: string };

/** The copy staff take to an email service. The database lets no comma, quote mark or formula into an address. */
export function listAsCsv(rows: readonly ListRow[]): string {
  return ["email,joined as,agreed at,wording version", ...rows.map((r) => [r.email, r.side === "lender" ? "investor" : "operator", r.agreed_at, r.wording].join(","))].join("\r\n") + "\r\n";
}
