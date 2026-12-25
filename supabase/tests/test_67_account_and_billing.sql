-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- Signed-in devices, membership records (billing off by default), counts and the staff queue.
create function pg_temp.act(who text, aal text default 'aal2', sid text default null) returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000' || who, true),
         set_config('request.jwt.claims', jsonb_build_object('aal', aal, 'session_id', '00000000-0000-0000-0000-00000000500' || sid)::text, true) $$;
create function pg_temp.m() returns public.memberships language sql security definer as $$ select * from public.memberships where user_id = '00000000-0000-0000-0000-0000000000c3' order by state <> 'ended' desc, started_at desc limit 1 $$;
create function pg_temp.ev(id text, kind text, at timestamptz, d jsonb default '{}') returns text language sql security definer as $$ select public.apply_billing_event(id, (pg_temp.m()).id, kind, at, d) $$;
grant execute on all functions in schema pg_temp to public;
insert into auth.sessions (id, user_id) values
  ('00000000-0000-0000-0000-000000005001', '00000000-0000-0000-0000-0000000000a1'), ('00000000-0000-0000-0000-000000005002', '00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-000000005003', '00000000-0000-0000-0000-0000000000a1'), ('00000000-0000-0000-0000-000000005009', '00000000-0000-0000-0000-0000000000b2'),
  ('00000000-0000-0000-0000-000000005004', '00000000-0000-0000-0000-0000000000c3'), ('00000000-0000-0000-0000-000000005005', '00000000-0000-0000-0000-0000000000d4');

-- Devices
set local role authenticated;
select pg_temp.act('a1', 'aal1', '1');
select public.note_sign_in('Chrome on Windows');
select public.note_sign_in('Safari on Mac');
select tests.ok((select count(*) = 1 from public.notifications where kind = 'sign_in_new_device') is not true, 'the first sign-in is not news');
select pg_temp.act('a1', 'aal1', '2');
select public.note_sign_in('Chrome on Windows');
select tests.ok(tests.count_rows('select 1 from public.notifications where kind = ''sign_in_new_device''') = 0, 'nor is the same kind of device');
select pg_temp.act('a1', 'aal1', '3');
select public.note_sign_in('Safari on iPhone');
select tests.ok(tests.count_rows('select 1 from public.notifications where kind = ''sign_in_new_device''') = 1, 'a new kind of device is');
select tests.ok((select count(*) = 3 and count(*) filter (where this_one) = 1 and bool_and(open) from public.my_sign_ins()), 'three devices, one of them this one');
select tests.ok((select device = 'Safari on iPhone' from public.my_sign_ins() where this_one), 'named once, by the first page of the session');
select tests.throws('select public.end_my_sign_in(''00000000-0000-0000-0000-000000005003'')', 'not the one in use', '22023');
select tests.throws('select public.end_my_sign_in(''00000000-0000-0000-0000-000000005009'')', 'never somebody else''s', 'P0002');
select public.end_my_sign_in('00000000-0000-0000-0000-000000005001');
select tests.ok((select not open from public.my_sign_ins() where id = '00000000-0000-0000-0000-000000005001'), 'signed out, and still in the history');
select tests.throws('select * from public.sign_ins', 'the table is closed', '42501');
select pg_temp.act('b2', 'aal1', '9');
select public.note_sign_in('<script>alert(1)</script>');
select tests.ok((select device = 'Unknown device' and count(*) over () = 1 from public.my_sign_ins()), 'only plain words are kept, and only their own');
select pg_temp.act('b2', 'aal1', '2');
select tests.throws('select public.note_sign_in(''Chrome on Windows'')', 'another member''s session is no session', '42501');
select pg_temp.act('a1', 'aal1', '1');
select tests.ok(not public.strong_session(), 'signed out means signed out, even with a copied token');
reset role;
update public.sign_ins set first_at = now() - interval '1 day' where user_id = '00000000-0000-0000-0000-0000000000a1';
insert into auth.sessions (id, user_id, created_at) values ('00000000-0000-0000-0000-000000005006', '00000000-0000-0000-0000-0000000000a1', now() - interval '1 hour');
set local role authenticated;
select pg_temp.act('a1', 'aal1', '3');
select public.note_sign_in('Safari on iPhone');
select public.note_sign_in('Safari on iPhone');
select tests.ok(tests.count_rows('select 1 from public.notifications where kind = ''sign_in_unfinished''') = 1, 'told once when somebody has the password and stops at the code');

-- Billing is off
select pg_temp.act('c3', 'aal2', '4');
select tests.ok((select not billing_open and covered and ref is null and founding_open from public.my_membership()), 'off: nobody needs a membership');
select tests.throws('select public.start_membership(''founding'')', 'and nobody can start one', '42501');
select tests.throws('select * from public.memberships', 'the table is closed', '42501');
select tests.throws('select public.apply_billing_event(''x:12345'', gen_random_uuid(), ''paid'', now())', 'a member can never say they have paid', '42501');
select tests.throws('select public.membership_covers(auth.uid())', 'nor ask about others', '42501');
reset role;
update public.platform_switches set enabled = true where key = 'billing';
set local role authenticated;
select tests.throws('select public.start_membership(''founding'')', 'checks come before payment', '22023');
select pg_temp.act('a1', 'aal1', '3');
select tests.throws('select public.start_membership(''founding'')', 'investors do not pay', '42501');
select tests.ok(tests.count_rows('select 1 from public.my_membership()') = 0, 'and see no membership');
reset role;
select tests.approve('00000000-0000-0000-0000-0000000000c3', 'operator');
select tests.approve('00000000-0000-0000-0000-0000000000a1', 'investor');
update public.platform_switches set enabled = true where key = 'listings';
select tests.ok(not public.may_discover('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000c3'), 'once billing is on, an operator without a membership is not shown to new investors');
set local role authenticated;
select pg_temp.act('c3', 'aal2', '4');
select tests.throws('select public.start_membership(''standard'')', 'the founding places come first', '22023');
select public.start_membership('founding');
select public.start_membership('founding');
select tests.ok((select state = 'started' and monthly_pence = 4000 and not covered from public.my_membership()), 'choosing a plan is not paying');
reset role;
select tests.ok((select count(*) = 1 from public.memberships), 'choosing twice makes one');
-- What the payment company says
select tests.ok(pg_temp.ev('t:evt_1', 'trial_started', now() - interval '20 days', '{"provider":"test","provider_ref":"sub_1"}') = 'applied', 'a trial starts');
select tests.ok(pg_temp.ev('t:evt_1', 'ended', now()) = 'repeat' and (pg_temp.m()).state = 'trial', 'the same message twice changes nothing');
select tests.ok((pg_temp.m()).trial_ends_at = now() - interval '13 days', 'seven days');
select pg_temp.ev('t:evt_3', 'payment_failed', now() - interval '12 days', '{"invoice":"INV-1","net_pence":4000,"vat_pence":800}');
select tests.ok(public.membership_covers('00000000-0000-0000-0000-0000000000c3'), 'fourteen days to put a failed payment right');
select pg_temp.ev('t:evt_4', 'paid', now() - interval '11 days', jsonb_build_object('invoice', 'INV-1', 'net_pence', 4000, 'vat_pence', 800, 'until', now() + interval '19 days'));
select tests.ok((pg_temp.m()).state = 'active' and (select status = 'paid' and vat_pence = 800 from public.billing_invoices), 'paid');
select tests.ok(pg_temp.ev('t:evt_2', 'payment_failed', now() - interval '12 days 1 hour', '{"invoice":"INV-1","net_pence":4000}') = 'late' and (pg_temp.m()).state = 'active' and (select status = 'paid' from public.billing_invoices), 'old news never undoes newer news');
select tests.ok(public.may_discover('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000c3'), 'found again');
delete from public.member_applications where user_id = '00000000-0000-0000-0000-0000000000c3';
select tests.ok(not public.member_approved('00000000-0000-0000-0000-0000000000c3', 'operator') and not public.may_discover('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000c3'), 'paying is never approval');
select tests.approve('00000000-0000-0000-0000-0000000000c3', 'operator');

set local role authenticated;
select tests.throws('select public.start_membership(''founding'')', 'one at a time', '22023');
select public.change_membership('switch', 'professional');
select tests.ok((select next_plan = 'professional' and plan = 'founding' and monthly_pence = 4000 from public.my_membership()), 'nothing changes until it is confirmed');
select public.change_membership('stay');
select public.change_membership('cancel');
select tests.ok((select cancel_on = paid_until and state = 'active' and covered from public.my_membership()), 'paid up to the end of the month');
select tests.throws('select public.change_membership(''cancel'')', 'once', '22023');
select public.change_membership('keep');
select tests.ok((select cancel_on is null from public.my_membership()), 'and can change their mind');
select public.change_membership('cancel');
select tests.ok((select number = 'INV-1' and net_pence = 4000 from public.my_invoices()), 'their invoices');
select tests.ok(public.export_my_data() -> 'memberships' -> 0 -> 'invoices' -> 0 ->> 'number' = 'INV-1' and public.export_my_data()::text like '%MEM-%', 'in their copy');
reset role;
select pg_temp.ev('t:evt_9', 'ended', now());
select tests.ok(not public.membership_covers('00000000-0000-0000-0000-0000000000c3') and (select count(*) = 1 from public.notifications where kind = 'membership_ended'), 'ended, and told');
select tests.ok(pg_temp.ev('t:evt_10', 'paid', now()) = 'late' and (pg_temp.m()).state = 'ended', 'an ended membership stays ended');
set local role authenticated;
select tests.ok((select not founding_open from public.my_membership()), 'the founding price does not come back');
select tests.throws('select public.start_membership(''founding'')', 'even if they ask', '22023');
select public.start_membership('standard');
reset role;
select tests.ok((pg_temp.m()).trial_days = 0 and (pg_temp.m()).monthly_pence = 5900, 'one free trial each');
-- The 50th place is the last
insert into auth.users (id, email) select ('00000000-0000-0000-0001-' || lpad(n::text, 12, '0'))::uuid, 'f' || n || '@example.test' from generate_series(1, 49) n;
insert into public.memberships (user_id, plan, monthly_pence, state, founding) select u.id, 'founding', 4000, 'active', true from auth.users u where u.email like 'f%@example.test' and u.id::text like '%-0001-%';
select tests.ok(public.founding_places_taken() = 50 and not public.founding_open_to('00000000-0000-0000-0000-0000000000b2'), 'fifty and no more');
delete from public.memberships where user_id::text like '%-0001-%';

-- Staff see memberships and totals; members do not
set local role authenticated;
select tests.throws('select * from public.membership_list()', 'staff only', '42501');
select tests.throws('select * from public.staff_numbers()', 'staff only', '42501');
select public.count_use('search');
select pg_temp.act('a1', 'aal1', '3');
select public.count_use('search') from generate_series(1, 12);
select public.count_use('anything else');
reset role;
select tests.ok((select amount = 12 and name = 'search' and source = '' from public.daily_counts), 'only an approved investor is counted, and only as a number');
insert into public.sandbox_members values ('00000000-0000-0000-0000-0000000000a1');
set local role authenticated;
select public.count_use('search');
reset role;
delete from public.sandbox_members;
select tests.ok((select amount = 12 from public.daily_counts), 'test logins are not counted');
set local role anon;
select public.count_visit('home', 'search_engine');
select tests.throws('select public.add_count(''home'', ''direct'')', 'not directly', '42501');
reset role;
select tests.ok((select count(*) = 1 from public.daily_counts), 'visitors are not counted while the switch is off');
update public.platform_switches set enabled = true where key = 'visitor_counts';
set local role anon;
select public.count_visit('home', 'search_engine');
select public.count_visit('home', 'https://example.test/?email=x');
reset role;
select tests.ok((select count(*) = 1 from public.daily_counts where name = 'home' and source = 'search_engine'), 'a page and one of five words');
set local role authenticated;
select pg_temp.act('d4', 'aal2', '5');
select tests.ok((select bool_and(hidden and amount is null) and count(*) = 6 from public.staff_numbers() n where n.name like 'use_%'), 'what one investor does is hidden, total included');
select tests.ok((select amount = 1 and side = 'search_engine' from public.staff_numbers() n where n.name = 'visit_home'), 'visitors by where they came from');
select tests.ok((select amount = 1 from public.staff_numbers() n where n.name = 'approved_now' and n.side = 'investor') and (select amount = 0 from public.staff_numbers() n where n.name = 'monthly_income_pounds'), 'approved members and income, worked out live');
select tests.ok((select state = 'ended' and member_name = 'Olivia Operator' from public.membership_list()), 'memberships, without the one never paid for');

-- Questions to staff
select pg_temp.act('a1', 'aal1', '3');
select public.ask_for_help('correction', 'My town is wrong (fictional)');
select public.ask_for_help('security', 'I did not sign in on Tuesday (fictional)');
select tests.ok((select bool_and(ref like 'HLP-%') and count(*) = 2 from (select ref from public.help_requests) x), 'each has a reference the member can quote');
select tests.throws('select assigned_to from public.help_requests', 'who deals with it is for staff', '42501');
select pg_temp.act('d4', 'aal2', '5');
select tests.ok((select kind = 'security' and priority = 'high' from public.help_queue() limit 1), 'a worry about an account comes first');
select public.assign_help_request((select id from public.help_queue() where kind = 'correction'), auth.uid(), 'high');
select tests.throws('select public.assign_help_request((select id from public.help_queue() limit 1), ''00000000-0000-0000-0000-0000000000a1'', ''high'')', 'only to staff', '22023');

-- Closing an account
reset role;
select pg_temp.ev('t:evt_11', 'paid', now(), jsonb_build_object('invoice', 'INV-2', 'net_pence', 5900, 'provider_ref', 'sub_2', 'until', now() + interval '30 days'));
select public.close_account('00000000-0000-0000-0000-0000000000c3');
select public.close_account('00000000-0000-0000-0000-0000000000a1');
select tests.ok((select bool_and(state = 'ended') and count(*) filter (where tell_provider) = 1 from public.memberships) and (select count(*) = 2 from public.billing_invoices), 'the membership stops, and what was paid is kept');
select tests.ok(not exists (select 1 from public.sign_ins where user_id = '00000000-0000-0000-0000-0000000000a1'), 'sign-ins go');
select tests.ok((select bool_or((x ->> 'keep_profile')::boolean) from jsonb_array_elements(public.clean_up_queue() -> 'logins') x where x ->> 'user_id' = '00000000-0000-0000-0000-0000000000c3'), 'the login is emptied, never deleted with its invoices');
select public.apply_billing_event('t:evt_12', (select id from public.memberships where tell_provider), 'ended', now() - interval '1 hour');
select tests.ok(not exists (select 1 from public.memberships where tell_provider), 'the payment company said it stopped, even if the news came late');
update public.memberships set ended_at = now() - interval '7 years';
update public.retention_periods set keep_for = '6 years', enabled = true where kind = 'memberships';
select public.run_retention();
select tests.ok(not exists (select 1 from public.billing_invoices), 'until their period is over');

-- Every table a member may read can really be read: no rule may use a function they cannot call.
set local role authenticated;
select pg_temp.act('b2', 'aal1', '9');
do $$
declare t record;
begin
  for t in select c.oid::regclass as name from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v') and has_any_column_privilege('authenticated', c.oid, 'select') loop
    begin
      execute format('select 1 from %s limit 1', t.name);
    exception when insufficient_privilege then raise exception 'FAIL: members cannot read %: %', t.name, sqlerrm;
    end;
  end loop;
end $$;
