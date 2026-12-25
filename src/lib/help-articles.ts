/** Help articles, in one place so the help centre and the quick search cannot disagree. Plain text only. */
export const HELP_GROUPS = [
  { key: "start", label: "Joining" },
  { key: "checks", label: "Checks and approval" },
  { key: "records", label: "Loans and records" },
  { key: "finding", label: "Finding people" },
  { key: "account", label: "Your account and sign-in" },
] as const;
export type HelpGroup = (typeof HELP_GROUPS)[number]["key"];
export type HelpArticle = { id: string; group: HelpGroup; q: string; a: string };

export const HELP_ARTICLES: readonly HelpArticle[] = [
  { id: "upload", group: "start", q: "What do I need to upload after I sign up?", a: "Investors upload nothing. Operators upload nothing to get started, and can add photos to a profile, past project or listing, and PDFs about a property to a listing. We do not ask for passports, bank statements or card details, so please do not send them. Getting started in your account lists each step and what you need for it." },
  { id: "sole-trader", group: "start", q: "I am a sole trader. Can I join as an operator?", a: "Yes. Choose Sole trader or Partnership on the Business page and give your trading name, business address and the year you started. Your profile says plainly that there is no Companies House record to check." },
  { id: "invitation-code", group: "start", q: "My invitation does not work", a: "Use the newest link or code you were sent, because it replaces the older one. Each works once, and some only with the email address they were sent to. Most last 14 days, and ones for past loans 30. If yours has run out, ask whoever invited you for a new one." },
  { id: "which-account", group: "start", q: "Should I join as an investor or an operator?", a: "Investor if you lend your own money to property projects. Operator if you borrow to buy, build or refurbish. You can add the other one later from your account, and each has its own checks." },
  { id: "existing-loan", group: "start", q: "Someone asked me to confirm a loan I made", a: "Use the code or link they sent you. It opens an investor account and lets you join that loan. Read the amount and dates before you accept them, and say no if they are not what you agreed." },
  { id: "what-checks", group: "checks", q: "What do you check before approving someone?", a: "Investors: email, phone, identity, address, proof of funds, the risk questions and whether the rules let us accept them. Operators: email, phone, identity, business, authority to act and past projects. The Verification page explains what each one does not tell you. These checks are built but not open yet." },
  { id: "send-documents", group: "checks", q: "Should I send you my passport or bank statement?", a: "No. Never send either by email or through a form. You will show them on a video call or to a specialist provider, and we write down only what was looked at, when and how. We do not keep a copy. A provider may, under its own privacy notice." },
  { id: "refused", group: "checks", q: "My application was not approved. What can I do?", a: "The reason is on the Your checks page. You can ask us to look again there, and somebody who did not make the first decision will do it." },
  { id: "projects", group: "records", q: "Can I show projects I finished before joining?", a: "You can add them now on the Past projects page, including any that went badly. Investors cannot see them while listings are switched off. They are always labelled self-reported and never counted with your loan track record. Once one is on your profile you can correct it but not delete it, unless you close your account." },
  { id: "record", group: "records", q: "How do I record a loan?", a: "On Home, press Record a loan, enter the terms you agreed privately and send the invite code to the other side. It counts as confirmed by both once they join, record the same terms, and you both confirm the funds were transferred." },
  { id: "who-sees-record", group: "records", q: "Who can see an operator's loan record?", a: "The operator, and investors we have approved once listings are open. It is part of the profile and cannot be switched off, so an operator cannot hide a delay or dispute that has been recorded. Loans nobody recorded do not appear. Amounts are rounded, dates are months, and lenders and loan names are never shown. An operator can also send a link to another member." },
  { id: "dispute", group: "records", q: "The other side confirmed a step I disagree with", a: "Open the loan, find the step (it may be under finished steps) and open the line below it that lets you update or dispute it. Choose Dispute and say why. It shows as disputed to both of you and stays on the record, so use messages to sort it out. If you cannot agree, choose Ask our staff for help with this loan. We can explain the record, but we do not decide who is right." },
  { id: "more-time", group: "records", q: "The repayment is going to be late", a: "The operator can ask for more time on the loan page, and the lender accepts or refuses. The first due date stays on the record either way. This does not change your loan agreement, so put any new date in writing between you." },
  { id: "correct-mistake", group: "records", q: "I typed the wrong amount or date", a: "Open the loan page and correct your side of the terms. The earlier entry stays in the history. If your terms and theirs no longer match, the loan says so until one of you corrects them." },
  { id: "money", group: "records", q: "Can I send the money through you?", a: "No. We never hold or move money. Pay each other directly, under an agreement your own solicitors have checked, and confirm new bank details by phone on a number you already had." },
  { id: "demo", group: "finding", q: "Can I contact an operator in the marketplace?", a: "Not yet. Everyone in the marketplace is fictional and introductions are switched off until we have specialist regulatory advice." },
  { id: "see-operators", group: "finding", q: "Why can I only see made-up operators?", a: "Showing real people to investors may need permission from the regulator, so we are waiting for a specialist solicitor to advise in writing. When it opens, investors and operators will both be checked and approved first." },
  { id: "sign-in", group: "account", q: "I cannot sign in", a: "Use Forgot password on the sign-in page. If you lost the device for two-step sign-in, enter your email and password, choose \"Lost your phone?\" and use one of your backup codes. If you have no codes, write to us from the Contact page. We will need to check who you are before resetting it." },
  { id: "two-step", group: "account", q: "Why do operators need two-step sign-in?", a: "Other members rely on what an operator's account shows, so we protect it with a code from an authenticator app as well as a password." },
  { id: "delete", group: "account", q: "Can I delete my account?", a: "Yes, from Your data in your account, where you can also download a copy of what we hold. Your profile and sign-in details are deleted. Some records are kept. Loan records you share with someone else stay, because they are their records too, and show \"Former member\" in place of your name. Your data lists everything we keep before you decide." },
  { id: "suspicious", group: "account", q: "I think somebody else has used my account", a: "Change your password from Security in your account, which signs out every other device. Then write to us from the Contact page and choose Signing in or my account. We never ask for your password or a sign-in code." },
  { id: "emails", group: "account", q: "How do I change which emails I get?", a: "Open Emails in your account. You can choose straight away, daily, weekly or never. Emails about your checks and your sign-in always come. We do not send these emails yet." },
];

const SMALL = new Set(["a", "an", "the", "i", "my", "is", "do", "to", "how", "can", "what", "of", "in", "on", "for"]);

/** Every word typed must appear somewhere. Questions that contain the words come before answers that do. */
export function searchHelp(query: string): HelpArticle[] {
  const words = query.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(" ").filter((w) => w && !SMALL.has(w));
  if (!words.length) return [...HELP_ARTICLES];
  const has = (text: string) => words.every((w) => text.toLowerCase().includes(w));
  const inQuestion = HELP_ARTICLES.filter((h) => has(h.q));
  return [...inQuestion, ...HELP_ARTICLES.filter((h) => !inQuestion.includes(h) && has(`${h.q} ${h.a}`))];
}
