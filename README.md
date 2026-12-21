# Cosignal MVP (stages 1 and 2)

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
4. Optional: change the "Confirm signup" and "Reset password" email templates to
   `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/app/onboarding` (signup) and
   `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery` (reset) so links work in any browser.
   Without this, the default PKCE links work only in the browser that requested them.

See [docs/ROADMAP.md](docs/ROADMAP.md) for what comes next.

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
| `/app/account/security` | members | Two-step sign-in (TOTP) |
| `/app/listings`, `/app/listings/new`, `/app/listings/[id]` | operators (AAL2) | Draft a development, send it for staff checks, take it down or close it |
| `/app/discover`, `/app/discover/[id]` | investors | Published listings, only while the `listings` switch is on (or for test logins) |
| `/app/introductions`, `/app/introductions/[id]` | investors, operators | Ask, accept or decline, private messages, document room, the investor's own checklist. Only while the `introductions` switch is on (or for test logins) |
| `/app/deals/[id]` (progress updates, reviews) | the two sides of a loan | The operator posts progress and delays, corrected but never edited. One review each after both confirm repayment, one reply. Staff can remove wording, never a rating or a delay |
| `/app/preferences` | investors | Choose whether operators can find you, by reference only |
| `/app/investors` | operators (AAL2) | Investors who chose to be found |
| `/app/files/[id]`, `/admin/files/[id]` | both sides, staff | Logs the view, then gives a one-minute download link |
| `/app/notifications` | members | What needs you, without names or amounts |
| `/admin/invites` | staff (AAL2) | Make and withdraw one-time codes for the private beta |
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
