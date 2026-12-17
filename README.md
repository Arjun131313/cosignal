# Cosignal MVP (stage 1)

Next.js 16 app for recording privately agreed UK property loans. Stage 1 covers accounts, two-step sign-in, roles, profiles and the Companies House company check. Rules for contributors (human or AI) are in CLAUDE.md.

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

## Connecting Supabase (when a project exists)

1. Apply the migrations in supabase/.
2. Set the variables in .env.local (see .env.example).
3. In Supabase Auth settings: add `<site>/auth/confirm` to the redirect URL allow list and keep TOTP MFA enabled.
4. Optional: change the "Confirm signup" and "Reset password" email templates to
   `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/app/onboarding` (signup) and
   `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery` (reset) so links work in any browser.
   Without this, the default PKCE links work only in the browser that requested them.

## Routes

| Route | Who | What |
| --- | --- | --- |
| `/` | everyone | Landing page |
| `/sign-up`, `/sign-in`, `/forgot-password`, `/update-password` | everyone | Account pages |
| `/auth/confirm` | email links | Confirms sign-up and reset links |
| `/auth/sign-out` | POST | Signs out |
| `/app` | members | Dashboard and set-up checklist |
| `/app/onboarding` | members | Choose investor / operator / builder |
| `/app/profile` | members | Edit profile |
| `/app/company` | operators (AAL2) | Companies House check |
| `/app/account/security` | members | Two-step sign-in (TOTP) |
| `/operators/[id]` | members | Operator profile from `operator_public_profiles` |
| `/admin` | staff (AAL2) | Staff console placeholder |
