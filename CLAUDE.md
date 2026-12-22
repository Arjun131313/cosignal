# Cosignal MVP: rules for Claude

@AGENTS.md

Working name "Cosignal" is a placeholder (see src/lib/brand.ts). The founder is not a developer: explain changes in plain British English (dates like 3 March 2027, amounts in £).

## Non-negotiable product rules
- Record, never execute: no code that moves money, signs agreements, sets rates, scores credit or decides eligibility. Copy must say "we never hold or move money".
- Two keys: a milestone is complete only when BOTH parties confirm. Conflicts show as Disputed.
- Negative history is permanent: no feature may let an operator delete or hide a delay, default or dispute.
- Closing an account keeps accepted loan records as "Former member". History tables open for deletion only inside `erase_loan_record()`, `erase_listing()`, `erase_past_project()` and `run_retention()`. Every period in `retention_periods` stays off until the founder confirms it, and `loan_records_negative` has no period until the founder decides.
- `export_my_data()` must cover every table that holds a member's data: when you add one, add it there, to `close_account()` and to the "Kept" and "Deleted" lists on `/app/account/data`.
- Investor privacy: operators and builders never see investor documents, balances or account details. The investor questionnaire (`investor_profiles`) is readable by that investor only; the risk answers are not stored.
- Past projects are typed in by the operator: always labelled self-reported, never counted with loan records, no gain or return worked out, and a problem once added can never be taken off. A sole trader or partnership is shown with "no Companies House record to check".
- The contact form is open to signed-in members; visitors wait for the `public_contact` switch, which stays off until the privacy notice is published. Operators are shown to members only through the `operator_public_profiles` view.
- Every badge (`ScopedBadge` in src/components/ui.tsx) states what was checked, when, from where, and its limits. Never call verification a credit check, a guarantee or an audit. Signal green is reserved for confirmed facts; possible matches are amber and "reviewed by staff".
- Marketplace (decided by the founder, 18 December 2026): discovery is the core product. It runs in demonstration mode with fictional data only (src/lib/marketplace). The `DemoBanner` in src/components/site-chrome.tsx must stay on every public page. Anything that would start a regulated activity (introductions, expressions of interest, investment) uses `DemoActionButton`, which sends nothing. Do not use "Gated", "coming soon, if lawful" or "hear if it opens" wording. Live introductions stay off for real users until written specialist regulatory advice.
- Real listings and introductions exist in the database but are OFF (`platform_switches`, all false). Only server code can turn one on, and only after the written legal advice. `sandbox_members` are test logins with made-up people who can use switched-off features with each other only. Every function that shows one member another member's listing, profile or message must go through `feature_open_with()`.
- Private messages: staff never read them. A report copies only the reported message for staff. An investor's name is hidden from the operator until an introduction is accepted. Files are PDFs about the property only, never identity papers or bank statements.
- An investor's payment notes (`lender_receipts`, `lender_loan_names`) are private to them: never shown to an operator or staff, never evidence, and never counted on a loan record or track record.
- Properties (`properties`) are private to the operator: a lender is never told that other loans or lenders share the building, on a page, in an alert or in an export. One update there becomes an ordinary update on each loan.
- A track record link that opens without an account (`/shared/[token]`, `visitor_track_record()`) stays off (`public_track_records` switch) until a solicitor has said yes. The operator ticks it for each link, and a visitor or a printed copy never sees more than a member with a link: rounded amounts, months, no lender, loan name or rate.
- Asking for an invitation (`/request-invitation`, `invitation_requests`) is off until the privacy notice is published and somebody answers the support address. It opens only when the switch AND its deletion period are both on. The answer to a visitor never says whether an address is known.
- Past loans (`past_loans`) are written down afterwards: always shown apart from loan records, never added to their figures, and the lender answers before seeing the operator's answer.
- Repayment plans are self-reported and every change is kept. A request for more time never moves the original due date: it stays on the record and the track record counts from it. Accepting one only records what the two sides said, and copy must say it does not change their agreement.
- What secures a loan (`loan_security`) is recorded by each side and never checked against the documents. Each company the operator linked is shown, and linking or unlinking one is itself a recorded change. A lender is told whether a charge with a date near theirs is on the operator's Companies House record, whether their own name is on it, and how many other charges are outstanding, never whose. `company_changes` holds register facts with no names, and is kept if the company is unlinked. The nightly company watch is off (`company_watch` switch) until real Companies House checks are on. Copy must not call either of them a check on the security or on the operator.
- Progress updates and reviews are never edited or deleted. Staff can remove the wording after a report; the rating, percentage and delay stay. A review needs both sides to have confirmed repayment. Investors' reviews show on the operator profile only while `listings` is open to the reader, with no name, loan or exact date; reviews of an investor are seen by the two sides only.
- Database functions that members can call start with `strong_session()`, `has_aal2()` or `is_staff_aal2()`, and write the audit log with `write_audit()`, never `log_event()`.
- Safeguards: automatic integrity flags (possible link between the two sides, implausibly fast repayment) are append-only and reviewed by staff with a reason. While a flag is open or upheld the loan counts as self-reported and cannot be "repaid on time". Checks use only facts both sides already see (no email domains, devices or addresses until the privacy assessment). Flags store the kind only. Members see only "under review" or "reviewed", never which check fired. A flag is never called fraud.
- Never show an interest rate, yield or return on a listing or profile: terms are agreed privately. Every figure on a profile or listing carries an evidence tier (self-reported, confirmed by both, independently verified) and is never blended.
- Public copy may say "capital investor" or "investor" for the capital side.
- Fictional data only in fixtures, tests and demos. Companies House fixtures (src/lib/companies-house/fixtures.ts) use ZZ0000xx numbers (a prefix Companies House does not issue; never use real prefixes such as FC, SC, NI, OC), made-up names and ZZ postcodes. Never add real people, real company numbers or real documents.
- No return claims anywhere in copy ("guaranteed", "safe", "risk-free", "passive income", headline rates).

## Security rules
- Secrets never go in code or in NEXT_PUBLIC_* variables. `SUPABASE_SERVICE_ROLE_KEY` and `COMPANIES_HOUSE_API_KEY` are read only in files that import "server-only", with two exceptions that run outside Next.js: `netlify/functions/nightly-clean-up.mts` (the first only) and `netlify/functions/company-watch.mts`.
- The service-role client (src/lib/supabase/admin.ts) is used only for writes members must not make themselves: all inserts/updates to `companies` and `company_officers` (members may only read them and delete their own company; `save_company_read()` in src/lib/company-watch.ts) and `verification_checks`, plus links to files in the private `listing-files` store (src/lib/file-link.ts, src/app/app/listings/file-actions.ts), photos in the private `project-photos` store (src/app/app/projects/actions.ts, src/app/app/properties/actions.ts, src/lib/photo.ts, src/lib/photo-store.ts), and closing an account with its clean-up (src/app/app/account/data/actions.ts, src/lib/clean-up.ts), and removing a lost authenticator app (src/lib/two-step-reset.ts, only straight after `use_two_step_backup_code()` or `allow_two_step_reset()`), always after a database function has said yes as the member. The one use with no member behind it is counting server failures (src/instrumentation.ts, src/lib/site-problems.ts), which stores no personal data. Members never write `verification_checks`.
- Every protected page and server action calls `requireMember(path)` (src/lib/session.ts). The proxy (src/proxy.ts) is only an optimistic first check.
- Two-step sign-in (TOTP, AAL2) is required for operators, staff and /admin; optional for investors and builders. The rules live in src/lib/access.ts and are unit tested.
- Significant actions call the `log_event(action, target, reason)` RPC. The audit log is append-only.
- Do not touch supabase/ from app work: the database schema has its own owner. Keep src/lib/database.types.ts in step with supabase/migrations.

## This Next.js version
- Next.js 16 with Cache Components: anything that reads cookies, headers, params or searchParams must sit inside `<Suspense>`. Pages follow the pattern `export default function Page() { return <Suspense fallback={<PageSkeleton/>}><Content/></Suspense> }`.
- Middleware is called Proxy here (src/proxy.ts). Read node_modules/next/dist/docs/ before using an unfamiliar API.
- CSP is set in next.config.ts. It uses 'unsafe-inline' for scripts because nonces do not work with the prerendered static shell.

## How to work
- Before coding: write or update a test in src/**/*.test.ts(x) or e2e/*.spec.ts.
- Check: `npm run typecheck && npm run lint && npm test && npm run test:e2e && npm run build` (set CHROME_PATH=/usr/bin/google-chrome if Playwright's Chromium is not installed).
- E2E tests run a production build with Supabase variables blanked, so they cover the "not configured" state. Signed-in journeys need a real or local Supabase project.
- After UI changes run the `copy-compliance-reviewer` and `privacy-guard` agents in .claude/agents.
- Never ask for passwords or API keys in chat. Never start a paid or cloud service without the founder's approval.
