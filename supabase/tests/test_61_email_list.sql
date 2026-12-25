-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- The email list: off by default, and staff see totals, a logged copy and a way to remove somebody.
set local role anon;
select tests.ok(not public.pilot_list_open(), 'starts off');
reset role;
update public.platform_switches set enabled = true where key in ('pilot_list', 'email_sending');
select tests.ok(not public.pilot_list_open(), 'nor until old addresses are being deleted');
update public.retention_periods set enabled = true where kind = 'pilot_list';
set local role anon;
select tests.ok(public.pilot_list_open(), 'open with both');
select public.join_discovery_waitlist('ivy.o''neil+list@example.test', 'lender', true, 'v1');
select public.join_discovery_waitlist('owen@example.test', 'operator', true, 'v1');
select public.join_discovery_waitlist('owen@example.test', 'lender', true, 'v1');
select tests.throws('select public.join_discovery_waitlist(''=cmd@example.test'', ''lender'', true, ''v1'')', 'no spreadsheet formulas', '22023');
select tests.throws('select public.join_discovery_waitlist(E''a@example.test\nb'', ''lender'', true, ''v1'')', 'one line only', '22023');
select tests.throws('select public.join_discovery_waitlist(''a,b@example.test'', ''lender'', true, ''v1'')', 'no commas', '22023');
select tests.throws('select public.join_discovery_waitlist(''a@example.test'', ''lender'', true, ''=1+1'')', 'nor formulas in the wording version', '22023');
select tests.throws('select * from public.pilot_list_totals()', 'visitors see no totals', '42501');
select tests.throws('select public.export_pilot_list()', 'nor the list', '42501');
select tests.throws('select public.remove_from_pilot_list(''owen@example.test'')', 'nor remove anybody', '42501');

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
set local request.jwt.claims = '{"aal":"aal2"}';
select tests.throws('select public.export_pilot_list()', 'members cannot copy it', '42501');
select tests.throws('select * from public.pilot_list_totals()', 'nor see totals', '42501');
select tests.throws('select public.remove_from_pilot_list(''owen@example.test'')', 'nor remove anybody', '42501');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d4';
set local request.jwt.claims = '{"aal":"aal1"}';
select tests.throws('select public.export_pilot_list()', 'staff need two steps', '42501');
set local request.jwt.claims = '{"aal":"aal2"}';
select tests.ok((select array_agg(side || total || last_week || unconfirmed) from public.pilot_list_totals()) = array['lender002', 'operator001'], 'nobody is on it until they confirm');
select tests.ok(jsonb_array_length(public.export_pilot_list()) = 0, 'so there is nobody to copy');
reset role;
select tests.ok((select count(*) from public.email_outbox where kind = 'confirm_list') = 2, 'one email for each address, not each side');
select set_config('t.owen', (select details ->> 'code' from public.email_outbox where to_email = 'owen@example.test'), true),
       set_config('t.ivy', (select details ->> 'code' from public.email_outbox where to_email like 'ivy%'), true);
set local role anon;
select tests.ok(public.confirm_list(current_setting('t.owen')) and public.confirm_list(current_setting('t.ivy')), 'the link confirms');
select tests.ok(not public.confirm_list('0000000000000000'), 'a made-up link does not');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d4';
select tests.ok((select array_agg(side || total || last_week || unconfirmed) from public.pilot_list_totals()) = array['lender220', 'operator110'], 'totals for each side');
select tests.ok(jsonb_array_length(public.export_pilot_list()) = 3, 'the whole list');
select tests.ok(public.remove_from_pilot_list(' Owen@example.test '), 'taken off');
select tests.ok(not public.remove_from_pilot_list('owen@example.test'), 'says when there was nobody');
select tests.ok(jsonb_array_length(public.export_pilot_list()) = 1, 'from both sides at once');
reset role;
select tests.ok((select count(*) from public.audit_log where action like 'pilot_list.%') = 4, 'copies and removals are logged');
select tests.ok(not exists (select 1 from public.audit_log where action like 'pilot_list.%' and (coalesce(target, '') || coalesce(reason, '')) like '%@%'), 'with no address');

-- People can take themselves off with their link, and an address nobody confirms goes after a week.
set local role anon;
select tests.ok(public.leave_list(current_setting('t.ivy')) and not public.leave_list(current_setting('t.ivy')), 'leaves with the link');
select public.join_discovery_waitlist('late@example.test', 'operator', true, 'v1');
reset role;
update public.discovery_waitlist set consented_at = now() - interval '8 days';
select tests.ok(public.drop_unconfirmed() = 1, 'never confirmed');
select tests.ok(not exists (select 1 from public.discovery_waitlist), 'so not kept');
