# Cosignal database (MVP stage 1)

This folder holds everything that defines Cosignal's database: the tables, who
may see or change what, and automatic tests that prove those rules hold. It is
written for Supabase (a hosted PostgreSQL database with built-in sign-in), but
nothing here has been sent to any hosted service yet.

## What is in this folder

| Path | What it is |
| --- | --- |
| `config.toml` | Settings for running Supabase on your own computer later (`supabase start`). |
| `migrations/20261217000001_stage1.sql` | The database itself: tables, privacy rules, helper functions. This is what gets applied to Supabase. |
| `tests/` | Local-only test files. **Never applied to Supabase.** |
| `tests/shim.sql` | A stand-in for the parts Supabase normally provides (sign-in users, the "who is signed in" function, the standard roles), so the tests can run on plain PostgreSQL. |
| `tests/seed.sql` | Made-up test people: Alice and Bob (investors), Olivia (operator with a company), Sam and Rita (staff), Nina (no roles yet). |
| `migrations/20261218000001_stage2_deals.sql` (+ `...02_stage2_tighten`, `...03_stage2_hardening`) | Stage 2: loan records, two-key milestones, append-only history and private messages. |
| `migrations/20261221000100_security_hardening.sql` | Two-step sign-in enforced by the database, a restricted audit log, agreed due dates on shared records and a message limit. See `docs/assessments/security-review.md`. |
| `migrations/20261221000250_export_closing_retention.sql` | A member's copy of their data, closing an account, and deleting old data (every period off until confirmed). |
| `migrations/20261222000260_member_details.sql` | Kind of business (company, partnership or sole trader), past projects with photos, the investor questionnaire, and the contact form with its staff inbox. |
| `migrations/20261223000100_lender_invitations.sql` | An operator's loan code also opens the lender's account: one person, that one loan, as an investor only, at most 25 new people in 30 days for each operator. |
| `migrations/20261223000300_audit_fixes.sql` | Fixes from the site audit: name changes are kept and shown to the other side of a loan, both sides see one outcome during a staff review, "confirmed by both" also needs both sides to confirm the funds step, start dates and the operator role are checked by the database, and a lost loan code can be replaced. |
| `migrations/20261223000110_past_loans.sql` | Loans that ended before the operator joined: self-reported until the lender answers for themselves, kept apart from loan records, with the same check for a connection between the two people. |
| `migrations/20261223000440_visitor_track_record.sql` | A track record link a bank can open without an account, chosen link by link. Switched off. |
| `migrations/20261223000450_invitation_requests.sql` | A visitor can ask for an invitation. Switched off. |
| `migrations/20261225000480_email_list.sql` | The email list for people who are not members yet: a switch, totals and a logged copy for staff. Switched off. |
| `migrations/20261225000500_member_approval.sql` | Nobody discovers a real operator, listing or investor until staff have checked and approved both sides. Applications, checks with end dates, two-person approval, appeals, and a support role. Applying is switched off until the privacy notice is published. |
| `migrations/20261225000510_emails_and_early_access.sql` | A queue for emails and what each member wants by email, applications for early access with a private link, invitations tied to one address, a confirmed email list, and references on contact messages. Emails are switched off. |
| `migrations/20261225000520_discovery.sql` | What an investor looks for (must have, preferred, flexible), one matching rule that says why, search for projects and operators, and saved items, shortlists, searches, private notes and alerts. Only approved members see anything through it. |
| `migrations/20261225000530_introduction_stages.sql` | What happens after two people meet: stages, questions before answering, replies and references in messages, requests for papers with who may open them, versions and end dates, meetings, blocking, an operator's private investor list, and a loan record that belongs to one introduction. |
| `migrations/20261225000540_loan_care.sql` | No repayment before both sides confirm the transfer (evidence first is the exception, and it never counts), two softer answers to a step, a reason beside changed terms, alerts 90 to 7 days before a due date, and an investor's private labels. |
| `migrations/20261225000550_account_and_billing.sql` | Devices signed in, records of memberships and invoices, daily counts with nobody in them, references and owners for questions to staff, and signing out that counts at once. Billing and visitor counts are switched off. |
| `migrations/20261225000560_funds_from.sql` | When an investor's money is free: a private reminder, never part of a match. |
| `migrations/20261225000570_operator_showcase.sql` | Portrait, logo, cover and listing photos in the private store, a short profile address, and reports about a profile. |
| `migrations/20261225000580_operator_records.sql` | An operator's loan record on their profile for approved investors, a filter by loan record, and the counts for comparing operators. |
| `migrations/20261223000460_monthly_updates.sql` | A monthly update for each lender, drafted from the record, checked and sent by the operator. |
| `migrations/20261223000470_blind_reviews_and_pauses.sql` | Reviews hidden until both are in or 30 days pass, with separate scores. The other side is told of a paused account. Settled disputes stay on the track record. An activity log for administrators. Deletion periods for questions and complaints, off. |
| `migrations/20261223000430_security_and_company_watch.sql` | What each side says secures a loan, the charges on the operator's Companies House record, and what changed since the last read. Reading on a timer is off. |
| `migrations/20261223000400_properties.sql` | One page per property: an operator writes one update, with budget and photos, and it becomes an ordinary update on every loan there. No lender is told about another. |
| `tests/test_*.sql` | The tests, each checking one rule. They run as a two-step session unless a test says otherwise. |
| `tests/run.sh` | Runs all the tests and prints PASS or FAIL for each. |

## The tables, in plain English

- **profiles** – one per person who signs up. Created automatically when they
  sign up. Holds name, country, town, a short bio (up to 2,000 characters) and
  whether their phone number has been verified.
- **member_roles** – what someone does on Cosignal: *investor*, *operator* or
  *builder*. A person can hold more than one and can add or remove their own.
- **name_changes** – names a member used while they had a loan record. Only the
  other side of that loan can see them. Deleted when the account closes. Before
  switching on a deletion period for loan records, decide when these go too.
- **staff_roles** – Cosignal staff: *admin*, *reviewer* or *support* (questions and
  contact messages only). Only our own server
  code can grant these. A staff login can never also be a member, and a member
  can never also be staff.
- **companies** – an operator's limited company, as found on Companies House
  (company number, name, status, insolvency history, charges, overdue
  accounts). Company numbers must be exactly 8 capital letters or digits, e.g.
  `01234567` or `SC123456`.
- **company_officers** – the company's directors and other officers from
  Companies House, and whether one of them matches the member.
- **verification_checks** – the *outcome* of identity, company and
  proof-of-funds checks: pending, passed, failed or expired, plus which
  provider did it and their reference number.
- **audit_log** – a permanent diary of important actions: who did what, to
  what, and why. Entries can be added but never edited or removed.
- **operator_public_profiles** (a "view", i.e. a ready-made read-only listing)
  – what members may see about operators: name, town, bio and the company's
  name, number, status, insolvency history and overdue-accounts flag.

- **deals** – a loan two members agreed privately: its name, the operator, the
  investor, and whether it is waiting for the other party, active or withdrawn.
  Started by one party, who gets a one-time code (stored only scrambled) to
  pass to the other. Once both have joined, no member can delete it, and it outlives a closed
  account.
- **deal_terms** – the amount, agreed yearly interest rate, term and start date
  *as each party recorded them*. A correction adds a new row; the old one stays.
- **deal_milestones** – the ten standard steps for each loan, from
  "Introduction completed" to "Reviews exchanged".
- **milestone_events** – the permanent history behind each step: confirm,
  dispute, delay, evidence (a description only, never the document) and cancel.
  A step is complete only when both parties confirm; a dispute from either side
  shows as Disputed. Nobody can edit these, and they can be deleted only with
  the whole loan record, once a confirmed retention period has passed.
- **deal_messages** – private messages between the two parties. Only those two
  can read them; staff and server code cannot. They cannot be edited or deleted.
- **my_deals** (a view) – your loan records with the other party's name only.

## The privacy rules

1. **Signed-out visitors see nothing at all.**
2. **Your profile is private to you.** Other members cannot read your profile
   row. The only exception is operators, whom members see through
   `operator_public_profiles`, which deliberately leaves out country, phone
   status and anything to do with verification.
3. **You can edit your own profile**, but you cannot change your account id,
   mark your own phone as verified, or alter when the profile was created.
4. **Verification results are read-only for members.** You can see your own
   results and nobody else's. Only our server code can record results.
5. **We never store documents, photos, bank balances or account numbers.** The
   verification providers hold those; we keep only the pass/fail outcome and
   the provider's reference. A test fails if anyone adds such a column.
6. **Company details are shared with all signed-in members** (they are public
   Companies House facts anyway), but **members cannot add or change them** –
   not even their own. Company and officer rows are written only by our server
   code (the service-role key), after it has checked the company with
   Companies House, so an operator cannot hide an insolvency history, overdue
   accounts, charges or a failed director match from their public profile. A
   member can only remove (unlink) their own company; its officers are removed
   with it.
7. **Staff can read everything but cannot change members' data** through the
   app, and cannot hand out staff roles from the app either.
8. **The audit log cannot be altered by anyone** – not members, not staff, not
   our server code, not even the database's owner account. New entries go in
   only through one function (`log_event`), which always records the
   signed-in person as the one who acted, so nobody can log something in
   someone else's name.

## Running the tests

You need PostgreSQL 15 or newer installed on the computer (Docker is not
needed). From the `app` folder:

```bash
# 1. Start a throwaway database server (one-off; data lives in /tmp).
#    PostgreSQL refuses to run as root, so on a server run these as the
#    'postgres' user.
initdb -D /tmp/pgdata -U postgres --auth=trust
pg_ctl -D /tmp/pgdata -o "-p 54329 -k /tmp" -l /tmp/pgdata/pg.log start

# 2. Run the tests.
npm run test:db

# 3. Stop the server when finished.
pg_ctl -D /tmp/pgdata stop
```

Each run creates a brand-new database, applies the migration, runs every test
and then deletes the database again. You should see `PASS` against all twenty-eight
tests and `28 passed, 0 failed`. Use `PGPORT`, `PGHOST` or `PGUSER` to point at
a different local server.

## Putting this on a real Supabase project (a later step)

Nothing here has been uploaded anywhere. To make it live, the founder will
need their own **free Supabase account** and a new project, set up by the
founder rather than by an AI agent. After that, a developer can link this folder to
the project with the Supabase command-line tool (`supabase link`, then
`supabase db push`) to apply the migration. The files in `tests/` are never
uploaded; Supabase already provides the real versions of what `shim.sql`
imitates.

## Notes for developers

- Billing: no payment company is connected. The missing piece is a server route that checks the company's signature and then calls `apply_billing_event()`. A payment page must expire within the hour, and the last one be expired when the operator chooses again, or a founding place could be given twice. Rows with `tell_provider` need the subscription cancelled at the company; its "ended" message clears them. Turn `billing` on only with the founder's yes.

- `operator_public_profiles` is a `security_invoker` view over the
  `SECURITY DEFINER` function `operator_public_profiles_rows()`. A profiles
  policy letting members read operators' rows would expose every column of
  those rows, and column grants cannot help because the same role must read
  all columns of its own row. The reasoning is in a comment in the migration.
  Column names: `id, full_name, location, bio, company_name, company_number,
  company_status, has_insolvency_history, accounts_overdue`. There is one row
  per operator company; an operator with no company yet appears once, with
  the company columns empty.
- `phone_verified`, verification rows, and all inserts and updates to
  `companies` and `company_officers` must be written with the service-role
  key on the server, never from the browser. Members hold only `select` on
  both tables, plus `delete` on their own `companies` row.
- Helper functions for the app: `is_staff()`, `has_role('investor')`,
  `log_event(action, target, reason)`.
