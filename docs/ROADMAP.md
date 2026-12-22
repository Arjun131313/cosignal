# Roadmap

Agreed by the founder on 18 December 2026, after an outside review of the product. Each stage ships as its own pull request with tests. Dates are not fixed.

## Direction change (18 December 2026, 12:25)

The founder reset the direction: the marketplace (discovering operators and developments, building relationships) is the core product. Verification, reputation, transparency and project tracking are what make it different. The marketplace now runs in demonstration mode with fictional data at /marketplace, with investor and operator dashboards at /demo/investor and /demo/operator. A demonstration banner sits on every public page; introductions and investment are switched off for real users until written specialist regulatory advice. The old /discover preview redirects to /marketplace.

## Ten-phase programme (18 December 2026, 18:25)

Adopted by the founder after a third outside review. North star: two fictional users complete the whole journey (sign-up, checks, discovery, introduction, messaging and document room, terms agreed privately, two-key milestones, construction updates, repayment or dispute, reviews) in the demonstration with no disabled buttons. Proof of funds and identity checks are simulated; nothing paid without the founder's approval. Each phase is its own pull request.

1. One proposition on every page and one dataset for every figure (this phase: Fernhollow loan book, refinance downside, listing security).
2. Design system and mobile (menu, overflow, banner, less text, About, Contact, Support, Trust Centre).
3. Investor and operator onboarding with simulated checks.
4. Development listing creation and investor discovery (investor profiles by opt-in, no balances or documents).
5. Simulated introductions, messaging and document rooms.
6. Financial analysis tools (sensitivity on value, costs, interest, delay, refinance loan to value, rent, interest cover, break-even, shortfall).
7. Investor and operator dashboards complete.
8. Administration and fraud controls.
9. Security, privacy and regulatory assessments, before anything goes live.
10. Private beta. The demonstration journey moves onto the real database in parts: listings with staff checks, notifications and reports (`20261221000210_listings.sql`); then invitation-only sign-up; introductions, messages and document rooms; project updates and reviews. Listings, introductions, messages and document rooms stay switched off for real members until the written legal advice; test logins can use them with each other. Progress updates and reviews work between the two sides of an existing loan record.

## Where we are

- Stage 1 (merged): sign-in, roles, profiles, two-step sign-in, Companies House check.
- Stage 2 (merged): loan records, two-key milestones, permanent history, private messages.

## Next

| # | Stage | What it adds | Status |
|---|-------|--------------|--------|
| 1 | Design pass | New look, demo without an account, sample operator profile, pricing page, separate pages for operators and lenders, dashboard previews with charts | Merged |
| 2 | Shareable track record | Operator profile and project history built from loan records. Every figure is labelled self-reported, confirmed by both, or confirmed with a document checked. Gaps are disclosed (loans entered by one side only, projects before joining). A link the operator controls. | Merged. Links open for signed-in members only until the written assessment (founder's decision, 18 December 2026) |
| 3 | Repayment tools | Repayment dashboard, loan maturity calendar with a calendar file (reminder 14 days before), monthly report per loan for each lender. Emailed reminders and reports need an email service the founder approves | In review |
| 4 | Safeguards | Checks against made-up loans and related-party confirmations and reviews (for example the same person, address, device or company on both sides), and a correction process that adds a correction without deleting the original | Link checks and staff review built (`20261218000009_safeguards.sql`, /admin/integrity). Corrections already append: terms are re-recorded and a position can be changed, with the old entries kept. Device and address checks wait for the privacy assessment |
| 5 | Assessments | Written UK financial regulatory perimeter assessment from a specialist solicitor, privacy (DPIA) and an independent security review | Internal security review done (`docs/assessments/security-review.md`). The solicitor's written advice and an independent penetration test need the founder |
| 6 | Paid pilot | About 10 real operators on the £40 founding plan. Measure how many still pay after three months | Needs stages 2 to 5 |
| 7 | Discovery | Finding private lenders, discovering operators and raising finance through the site. A full fictional demonstration is at /marketplace, with a pilot list on the homepage (email and side only, consent recorded, capped at 200 sign-ups an hour). The one email sent when it opens must ask people to confirm, and unconfirmed addresses are deleted | Demonstration built. Switched on for real users only if the written assessment says it can be done lawfully |

## Pricing

- Lenders and investors: free.
- Founding operators: £40 a month, kept for the first 50 for as long as they stay members.
- Later: Standard £59, Professional £99, Business (several logins) £149 a month.
- No commission and no fee linked to any loan.

The prices live in `src/lib/pricing.ts` and are tested.

## Rules that do not change

- We never hold or move money, set rates, sign agreements or decide who may lend.
- A fact counts only when both parties confirm it; negative history is permanent, and closing an account does not remove it.
- Discovery, rates and any feature that could be a financial promotion stay gated until the written legal assessment.
- Before launch, check the founder's employer's outside-interests policy.
