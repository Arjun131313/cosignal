# Gablevest MVP (stages 1 and 2)

Next.js 16 app for recording privately agreed UK property loans. Stage 1 covers accounts, two-step sign-in, roles, profiles and the Companies House company check. Stage 2 adds loan records with two-key milestones (both sides must confirm), an append-only history and private messages between the two parties. Rules for contributors (human or AI) are in CLAUDE.md.

## Run it

```bash
npm install
cp .env.example .env.local   # optional: without Supabase values the app shows a setup notice
npm run dev                  # http://localhost:3000
```

## Checks

```bash
npm run typecheck
npm run lint
npm test                                     # Vitest unit tests
CHROME_PATH=/usr/bin/google-chrome npm run test:e2e   # Playwright, desktop and mobile
npm run build
```

## Signed-in browser tests on a private copy

`e2e-live/local/stack.sh start` runs a throwaway database and sign-in service on this computer (needs local PostgreSQL, see supabase/README.md). Then:

```bash
set -a; . /tmp/cosignal-local/env; set +a
npx next build && npx next start --port 3200 &
npx playwright test -c e2e-live local/
```

It never touches a hosted project, and the people in it are made up.

## Connecting Supabase (when a project exists)

1. Apply the migrations in supabase/.
2. Set the variables in .env.local (see .env.example).
3. In Supabase Auth settings: add `<site>/auth/confirm` to the redirect URL allow list and keep TOTP MFA enabled.
4. Required: change the "Confirm signup" and "Reset password" email templates to
   `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/app/onboarding` (signup) and
   `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery` (reset) so links work in any browser.
   Without this, a link opened on another device or in another browser fails, for example an email read on a phone after signing up on a laptop.

See [docs/ROADMAP.md](docs/ROADMAP.md) for what comes next.

## Closing accounts and deleting old data

- Closing an account is immediate and permanent. `close_account()` in the database keeps accepted loan records (the other person's record too) and shows "Former member". Files and the login are then deleted by `src/lib/clean-up.ts`.
- `netlify/functions/nightly-clean-up.mts` runs at about 3:20 each night on the published site only. It retries anything left over, then deletes old data of the kinds switched on in `retention_periods`.
- Applying to be approved (`/app/verification`) opens once the privacy notice is published and this has run in the Supabase SQL editor: `update platform_switches set enabled = true where key = 'verification';`. Two staff logins are needed, because the person who recommends cannot approve. Approval alone shows nobody anything: `listings` has to be on as well.
- Emails go out once Resend is set up, `RESEND_API_KEY`, `EMAIL_FROM` and `NEXT_PUBLIC_SITE_URL` are set, and this has run: `update platform_switches set enabled = true where key = 'email_sending';`. Applications and the email list stay closed without it, because an application cannot be confirmed and nobody on the list could leave. Resend's free plan sends 100 emails a day and 3,000 a month: past that, emails wait and go out later, so move to a paid plan before a busy advert.
- Search engines are asked to stay away until `SITE_PUBLIC=on` is set on the server. Then only the fixed public pages (`src/lib/public-pages.ts`) are listed in `/sitemap.xml`; accounts, shared records and private links never are.
- `MAINTENANCE=on` shows one "back soon" page at every address. Both settings need a redeploy.
- `/status` shows only what the site can check about itself. It is not a record of past outages.
- `/launch` is the page for adverts: what it is for, one email box with a choice of side (at the top; who holds the address is on `/early-access/privacy`, linked from beside the box and the footer), and the benefits, checks and evidence labels (worded in `src/lib/benefits.ts`). Send each audience to `/launch?as=investor` or `/launch?as=operator` to have their choice made already.
- The email list (`/launch`, `/early-access`) opens once `EMAIL_LIST_OWNER` and `EMAIL_LIST_CONTACT` are set and this has run in the Supabase SQL editor: `update platform_switches set enabled = true where key = 'pilot_list'; update retention_periods set enabled = true where kind = 'pilot_list';`. Set the first to false to close it.
- Every period is a draft and switched OFF. To change or switch one on, as server code (service role) or in the Supabase SQL editor, for example: `update retention_periods set keep_for = '12 months', enabled = true where kind = 'notifications';`. Check `/admin/retention` first to see how much it would delete. Deleting cannot be undone.
- `loan_records_negative` (delays, disputes, late or unconfirmed repayment) has no period on purpose: the founder has not decided whether negative history may ever be deleted.
- A company unlinked from an operator with loan records cannot be linked by anyone else until staff have looked into it and the row is removed: `delete from company_history where company_number = '...';`.

## Routes

| Route | Who | What |
| --- | --- | --- |
| `/` | everyone | Landing page |
| `/demo` | everyone | Interactive loan record with fictional data; runs in the browser, saves nothing |
| `/sample-profile` | everyone | Preview of a shareable operator track record (fictional) |
| `/pricing` | everyone | Plans from `src/lib/pricing.ts` |
| `/discover` | anyone | Discovery preview with fictional operators (not live) and the discovery waiting list |
| `/for-operators`, `/for-lenders` | everyone | Pages for each audience, with a dashboard preview |
| `/sign-up`, `/sign-in`, `/forgot-password`, `/update-password` | everyone | Account pages |
| `/auth/confirm` | email links | Confirms sign-up and reset links |
| `/auth/sign-out` | POST | Signs out |
| `/app` | members | Dashboard and set-up checklist |
| `/app/onboarding` | members | Choose investor / operator / builder |
| `/app/profile` | members | Edit profile |
| `/app/company` | operators (AAL2) | Companies House check |
| `/app/account/security` | members | Two-step sign-in (TOTP), backup codes, and replacing a lost phone with a code |
| `/app/account/data` | members | Download a copy of your data (to read, or as JSON), or close your account |
| `/account-closed` | everyone | Where closing an account ends |
| `/account-suspended` | suspended members | The only page they can open until staff lift it |
| `/app/help` | members | Write to staff about a loan, your account or a complaint, and read the answers |
| `/app/listings`, `/app/listings/new`, `/app/listings/[id]` | operators (AAL2) | Draft a development, send it for staff checks, take it down or close it |
| `/app/discover`, `/app/discover/[id]` | investors | Published listings, only while the `listings` switch is on (or for test logins) |
| `/app/introductions`, `/app/introductions/[id]` | investors, operators | Ask, accept or decline, private messages, document room, the investor's own checklist. Only while the `introductions` switch is on (or for test logins) |
| `/app/deals/[id]` (progress updates, reviews) | the two sides of a loan | The operator posts progress and delays, corrected but never edited. One review each after both confirm repayment, one reply. Staff can remove wording, never a rating or a delay |
| `/app/preferences` | investors | Choose whether operators can find you, by reference only |
| `/app/investors` | operators (AAL2) | Investors who chose to be found |
| `/app/files/[id]`, `/admin/files/[id]` | both sides, staff | Logs the view, then gives a one-minute download link |
| `/app/notifications` | members | What needs you, without names or amounts |
| `/admin/invites` | staff (AAL2) | Make and withdraw one-time codes for the private beta |
| `/admin/retention` | staff (AAL2) | How long each kind of data is kept and what is past its period (read only) |
| `/admin/members`, `/admin/members/[id]` | staff (AAL2) | Find a member. Administrators can suspend, lift a suspension and reset two-step sign-in, always with a reason |
| `/admin/loans`, `/admin/loans/[id]` | staff (AAL2) | Loans with a disputed step, read only and logged, without private messages |
| `/admin/problems` | staff (AAL2) | Server failures by page and reference, and when the nightly job last worked |
| `/admin/companies` | staff (AAL2) | Write a letter with a one-time code to a company's registered office, or refuse one. The code is shown once and only its hash is kept |
| `/admin/help` | staff (AAL2) | Answer questions and complaints |
| `/admin/listings`, `/admin/reports` | staff (AAL2) | Check listings before publishing; answer reports from members |
| `/app/deals` | investors, operators | Your loan records and their progress |
| `/app/deals/new` | investors, operators | Start a loan record and get a one-time code for the other party |
| `/app/deals/join` | investors, operators | Join a loan record with a code |
| `/app/deals/[id]` | the two parties | Terms, milestones (confirm, dispute, delay, evidence, cancel) and history |
| `/app/deals/[id]/messages` | the two parties | Private messages (staff cannot read them) |
| `/app/repayments` | lenders, operators | Open loans, due in 90 days, past due, maturity calendar and a calendar file (`/app/repayments/calendar.ics`) |
| `/app/reports` | lenders, operators | Monthly report of what was recorded, for all loans or one loan (`?month=2026-12&loan=…`) |
| `/app/track-record` | operators (AAL2) | Your track record, built only from loan records, and the links you have shared |
| `/app/shared/[token]` | signed-in members with the link | An operator's shared track record: rounded amounts, month dates, no loan names or lenders |
| `/operators/[id]` | members | Operator profile from `operator_public_profiles` |
| `/admin` | staff (AAL2) | Staff console placeholder |
