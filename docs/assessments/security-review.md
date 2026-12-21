# Security review, 21 December 2026

An internal review of the code, the database rules, the live test site's public
behaviour and the Supabase security advisor. It is not an independent
penetration test, which is still needed before real members' data is held.

"Fixed here" means fixed by the pull request that adds this file. Nothing is
fixed on the live test site until the migration is applied to cosignal-dev and
the site is deployed.

## Fixed here

| Severity | Finding | Fix |
| --- | --- | --- |
| High | Two-step sign-in for operators was enforced by the pages, not by the database. Someone with an operator's password could call the database directly and act as them. | `strong_session()` and restrictive policies. Functions that act for a member use `member_uid()`, which is empty without a strong session. |
| High | Staff with only a password could read profiles, companies, checks and the audit log directly. | Those policies now need a two-step session. |
| High | A crafted sign-in or confirmation link could send a person to another website after signing in (`/\t/evil.example`). | `safeNextPath` rejects control characters and backslashes and checks the origin with the URL parser. |
| Medium | Members could write any entry, including staff-looking ones, into the audit log. | `log_event` accepts seven named actions with length and hourly limits. Everything else goes through the internal `write_audit`. |
| Medium | An operator could hide an overdue loan from a shared track record by re-recording a longer term alone. | The shared record uses the last due date both sides recorded. |
| Medium | No limit on messages. | 100 an hour for each sender. |
| Medium | Other signed-in devices stayed signed in after a password change. | They are now signed out. |
| Low | The operator page could be read as proof that the member runs the linked company. | The page now says it does not show that. |

## Still open

| Needed before | Item |
| --- | --- |
| Any real member | Privacy notice, controller name and contact address on the site. Sign-up is open to anyone today. |
| Any real member | Confirm the periods in `retention_periods` with the solicitor, then switch them on. Members can now export their data and close their account (`20261221000250_export_closing_retention.sql`), but nothing old is deleted until then. |
| Any real member | Supabase's own sign-in log (`auth.audit_log_entries`) keeps names and email addresses after an account is closed. Decide how long, and turn off database storage of it or clear it. Backups also keep deleted data until they expire. |
| Any real member | Leaked-password checks and automatic backups. Both need the paid Supabase plan. |
| Any real member | An email service of our own for sign-in emails, and an alert when something fails. |
| Any real member | An independent penetration test. |
| Live company checks | A confirmed link between the member and the company. Today the first operator to enter a company number gets it. |
| Live company checks | A company with insolvency history must stay on the record after it is unlinked. (Since `20261221000250`, a company unlinked from an operator with loan records cannot be linked by someone else without a staff check, but the insolvency fact itself is still lost.) |
| Shared records leaving the member area | A dispute that is later resolved should still be shown as having happened. |
| Beta | Confirm `NEXT_PUBLIC_SITE_URL` and the Supabase redirect list hold only our own addresses. |
| Beta | Sign-in limits: our server makes the calls, so Supabase may see many members as one address. Test, then add our own limit. |
| Later | Remove `unsafe-inline` from the script policy. |
| Later | A second reviewer for staff decisions. |

## What was checked

- Every member-callable database function, every policy, and a test that fails if a new function skips the session check (`test_35`).
- Dependencies: `npm audit` reports no known vulnerabilities.
- Live headers: content security policy, HSTS, frame and content-type protection are present. `.env` and `.git` are not exposed.
- Row-level security is on for every table. The waitlist table deliberately has no policy, so nobody can read it through the API.
- Not checked: Netlify and Supabase account settings, staff devices, load or denial-of-service resistance.
