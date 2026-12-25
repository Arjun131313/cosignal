-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- Two-step sign-in is enforced by the database, whatever the web pages do.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select set_config('t.code', (select invite_code from public.create_deal('Loan T', 'operator', 1000, 5, 6, '2027-01-01')), true);
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select public.accept_deal_invite(current_setting('t.code'), 1000, 5, 6, '2027-01-01');
select set_config('t.deal', (select id::text from public.deals), true);
select set_config('t.m', (select id::text from public.deal_milestones where pos = 1), true);

-- An operator with the password only (aal1): sees and does nothing.
set local request.jwt.claims = '{"aal":"aal1"}';
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select tests.ok(not public.strong_session(), 'operator on aal1 is not a strong session');
select tests.ok(tests.count_rows('select id from public.deals') = 0, 'no deals');
select tests.ok(tests.count_rows('select * from public.deal_terms') = 0, 'no terms');
select tests.ok(tests.count_rows('select * from public.deal_milestones') = 0, 'no milestones');
select tests.ok(tests.count_rows('select * from public.deal_messages') = 0, 'no messages');
select tests.ok(tests.count_rows('select * from public.companies') = 0, 'no companies');
select tests.ok(tests.count_rows('select * from public.verification_checks') = 0, 'no checks');
select tests.ok(tests.count_rows('select * from public.my_deals') = 0, 'my_deals empty');
select tests.ok(tests.count_rows('select * from public.my_track_record()') = 0, 'track record empty');
select tests.ok(tests.count_rows('select * from public.my_repayments()') = 0, 'repayments empty');
select tests.ok(tests.count_rows('select * from public.operator_public_profiles') = 0, 'operator directory empty');
select tests.throws('select public.create_deal(''Loan X'', ''operator'', 1, 1, 1, ''2027-01-01'')', 'cannot start a loan', '42501');
select tests.throws(format('select public.record_milestone_event(%L, ''confirm'')', current_setting('t.m')), 'cannot confirm', '42501');
select tests.throws('select public.create_track_record_share(''x'')', 'cannot make a link', '42501');
select tests.throws(format('insert into public.deal_messages (deal_id, sender_id, body) values (%L, %L, ''hi'')', current_setting('t.deal'), '00000000-0000-0000-0000-0000000000c3'), 'cannot message', '42501');
select tests.ok(tests.affected('update public.profiles set bio = ''x''') = 0, 'cannot edit profile');
-- Dropping the operator role must not be a way round it.
select tests.ok(tests.affected('delete from public.member_roles') = 0, 'cannot drop the operator role');
-- The app can still see that a code is needed.
select tests.ok(tests.count_rows('select * from public.profiles') = 1 and tests.count_rows('select * from public.member_roles') = 1, 'own profile and roles readable');

-- An investor without an authenticator app is not asked for one.
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select tests.ok(tests.count_rows('select id from public.deals') = 1, 'investor without a factor still reads their loan');
select public.record_milestone_event(current_setting('t.m')::uuid, 'confirm');
-- An investor who has set one up must use it.
reset role;
insert into auth.mfa_factors (user_id, status) values ('00000000-0000-0000-0000-0000000000a1', 'verified'), ('00000000-0000-0000-0000-0000000000b2', 'unverified');
set local role authenticated;
select tests.ok(tests.count_rows('select id from public.deals') = 0, 'investor with a factor needs the code');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
select tests.ok(public.strong_session(), 'a half-finished set-up does not lock anyone out');

-- Staff with the password only read nothing but their own rows.
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d4';
select tests.ok(tests.count_rows('select * from public.profiles') = 1, 'staff on aal1: own profile only');
select tests.ok(tests.count_rows('select * from public.member_roles') = 0, 'staff on aal1: no member roles');
select tests.ok(tests.count_rows('select * from public.staff_roles') = 1, 'staff on aal1: own staff role only');
select tests.ok(tests.count_rows('select * from public.companies') = 0, 'staff on aal1: no companies');
select tests.ok(tests.count_rows('select * from public.verification_checks') = 0, 'staff on aal1: no checks');
select tests.ok(tests.count_rows('select * from public.audit_log') = 0, 'staff on aal1: no audit log');

-- Nothing new may slip past: every SECURITY DEFINER function a member can call
-- must use a two-step helper, unless it is listed here with a reason.
reset role;
select tests.ok(not exists (
  select 1 from pg_proc p
  where p.pronamespace = 'public'::regnamespace and p.prosecdef
    and has_function_privilege('authenticated', p.oid, 'execute')
    and p.prosrc !~ 'member_uid\(|strong_session\(|has_aal2\(|is_staff_aal2\(|is_support_aal2\(|is_admin_aal2\(|deal_side\(|is_deal_party\('
    and p.proname not in (
      'is_staff', 'has_role',             -- say only what the caller is
      'has_aal2', 'is_staff_aal2', 'is_support_aal2',        -- the checks themselves
      'log_event',                        -- records the caller's own sign-in steps
      'use_two_step_backup_code',         -- for someone whose phone is lost; only says whether the code was right
      'my_suspension',                    -- a suspended member has no strong session
      'join_discovery_waitlist', 'pilot_list_open', -- public form
      'my_early_access', 'confirm_early_access', 'withdraw_early_access', 'confirm_list', 'leave_list', 'invitation_state', -- for whoever holds a private link, signed in or not
      'count_visit',                      -- adds one to a total, and never learns who
      'contact_form_open', 'send_contact_message')), -- for someone who lost their authenticator app
  'every member-callable function checks two-step sign-in: ' || coalesce((
    select string_agg(p.proname, ', ') from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.prosecdef and has_function_privilege('authenticated', p.oid, 'execute')
      and p.prosrc !~ 'member_uid\(|strong_session\(|has_aal2\(|is_staff_aal2\(|is_support_aal2\(|is_admin_aal2\(|deal_side\(|is_deal_party\('), ''));
