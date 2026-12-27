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
select tests.ok((select array_agg(side || total || last_week || unconfirmed) from public.pilot_list_totals()) = array['lender220', 'operator110'], 'on it as soon as they join');
select tests.ok(jsonb_array_length(public.export_pilot_list()) = 3, 'the whole list');
reset role;
select tests.ok((select count(*) from public.email_outbox where kind = 'list_welcome') = 2, 'one email for each address, not each side');
select set_config('t.owen', (select details ->> 'code' from public.email_outbox where to_email = 'owen@example.test'), true),
       set_config('t.ivy', (select details ->> 'code' from public.email_outbox where to_email like 'ivy%'), true);
set local role anon;
select public.join_discovery_waitlist('owen@example.test', 'operator', true, 'v2');
select tests.ok(not public.leave_list('0000000000000000'), 'a made-up link takes nobody off');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d4';
select tests.ok((select array_agg(side || total) from public.pilot_list_totals()) = array['lender2', 'operator1'], 'joining twice counts once');
select tests.ok(jsonb_array_length(public.export_pilot_list()) = 3, 'and is one line');
select tests.ok(public.remove_from_pilot_list(' Owen@example.test '), 'taken off');
select tests.ok(not public.remove_from_pilot_list('owen@example.test'), 'says when there was nobody');
select tests.ok(jsonb_array_length(public.export_pilot_list()) = 1, 'from both sides at once');
reset role;
select tests.ok((select count(*) from public.audit_log where action like 'pilot_list.%') = 4, 'copies and removals are logged');
select tests.ok(not exists (select 1 from public.audit_log where action like 'pilot_list.%' and (coalesce(target, '') || coalesce(reason, '')) like '%@%'), 'with no address');

-- People can take themselves off with their link, and it takes off both sides.
set local role anon;
select tests.ok(public.leave_list(current_setting('t.ivy')) and not public.leave_list(current_setting('t.ivy')), 'leaves with the link');
select public.join_discovery_waitlist('pat@example.test', 'operator', true, 'v1');
select public.join_discovery_waitlist('pat@example.test', 'lender', true, 'v1');
reset role;
select tests.ok((select count(*) from public.email_outbox where to_email = 'pat@example.test') = 1, 'one welcome for both sides');
select tests.ok((select bool_and(consent_version = 'v1' and consented_at is not null and link_hash is not null) from public.discovery_waitlist where email = 'pat@example.test'), 'what they agreed to is kept, with a way off');
select set_config('t.pat', (select details ->> 'code' from public.email_outbox where to_email = 'pat@example.test'), true);
select tests.ok(public.leave_list(current_setting('t.pat')), 'one link');
select tests.ok(not exists (select 1 from public.discovery_waitlist), 'takes off both');

-- An address that somebody keeps typing in gets three emails a day, and is not added without one.
set local role anon;
select public.join_discovery_waitlist('pat@example.test', 'lender', true, 'v1');
reset role;
delete from public.discovery_waitlist;
set local role anon;
select public.join_discovery_waitlist('pat@example.test', 'lender', true, 'v1');
reset role;
delete from public.discovery_waitlist;
set local role anon;
select public.join_discovery_waitlist('pat@example.test', 'lender', true, 'v1');
reset role;
select tests.ok(not exists (select 1 from public.discovery_waitlist), 'a fourth in a day adds nobody, and says nothing');

-- Nobody stays on the list without a way off, and nobody taken off is then welcomed.
set local role anon;
select public.join_discovery_waitlist('quin@example.test', 'lender', true, 'v1'), public.join_discovery_waitlist('ray@example.test', 'lender', true, 'v1'), public.join_discovery_waitlist('sue@example.test', 'lender', true, 'v1');
reset role;
update public.email_outbox set status = 'sending', attempts = 1 where to_email = 'quin@example.test';
select public.finish_email((select id from public.email_outbox where to_email = 'quin@example.test'), false, 'refused', true);
select tests.ok(not exists (select 1 from public.discovery_waitlist where email = 'quin@example.test'), 'an address that cannot be reached comes off');
update public.email_outbox set created_at = now() - interval '3 days' where to_email = 'ray@example.test';
select public.drop_unconfirmed();
select tests.ok((select array_agg(email) from public.discovery_waitlist) = array['sue@example.test'], 'so does one whose welcome waited too long');
set local role authenticated;
select tests.ok(public.remove_from_pilot_list('sue@example.test'), 'staff take somebody off');
reset role;
select tests.ok(not exists (select 1 from public.email_outbox where to_email = 'sue@example.test'), 'before they are welcomed');
-- Full for the hour is the same answer for everybody, on the list or not.
insert into public.discovery_waitlist (email, side, consent_version, confirmed_at) select 'n' || n || '@example.test', 'lender', 'v1', now() from generate_series(1, 200) n;
set local role anon;
select tests.throws('select public.join_discovery_waitlist(''n1@example.test'', ''lender'', true, ''v1'')', 'on it already', '54000');
select tests.throws('select public.join_discovery_waitlist(''new@example.test'', ''lender'', true, ''v1'')', 'or not', '54000');
reset role;
delete from public.discovery_waitlist;
-- The nightly clean-up leaves people who joined alone: retention_periods covers them.
insert into public.discovery_waitlist (email, side, consent_version, consented_at, confirmed_at) values ('old@example.test', 'lender', 'v1', now() - interval '8 days', now() - interval '8 days');
select tests.ok(public.drop_unconfirmed() = 0, 'nobody is dropped for not confirming');
