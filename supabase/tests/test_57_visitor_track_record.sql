-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- A link that opens without an account: off, opt-in, and never more than a member's link shows.
create function pg_temp.act(who text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000' || who, true), set_config('request.jwt.claims', '{"aal":"aal2"}', true) $$;
create function pg_temp.visitor() returns void language sql as $$ select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true) $$;
grant execute on all functions in schema pg_temp to public;
set local role authenticated;
select pg_temp.act('c3');
select set_config('t.c', (select invite_code from public.create_deal('Secret Street', 'operator', 52000, 9, 12, '2025-02-14')), true);
select tests.ok(not public.visitor_links_open(), 'starts off');
select tests.throws('select public.create_track_record_share(''Bank'', true)', 'cannot be made while off', '42501');
select set_config('t.member', (select token from public.create_track_record_share('Member only')), true);
reset role;
update public.platform_switches set enabled = true where key = 'public_track_records';
set local role authenticated;
select set_config('t.bank', (select token from public.create_track_record_share('Bank', true)), true);
select tests.ok((select bool_or(for_visitors) from public.track_record_shares), 'the operator can see which kind it is');
select tests.throws('select public.visitor_track_record(''x'')', 'members use the ordinary link', '42501');
select set_config('t.rows', (select jsonb_agg(to_jsonb(r) - 'operator_id')::text from public.track_record_for_share(current_setting('t.bank')) r), true);

select set_config('t.facts', (select jsonb_agg(to_jsonb(f))::text from public.operator_company_facts('00000000-0000-0000-0000-0000000000c3') f), true);

set local role anon;
select pg_temp.visitor();
select tests.ok(public.visitor_track_record(current_setting('t.member')) is null and public.visitor_track_record('nonsense') is null, 'other links do not open');
select tests.ok(public.visitor_track_record(current_setting('t.bank')) -> 'loans' = current_setting('t.rows')::jsonb, 'the same loans a member sees');
select tests.ok(public.visitor_track_record(current_setting('t.bank')) -> 'facts' = current_setting('t.facts')::jsonb, 'and the same company facts');
select tests.ok(public.visitor_track_record(current_setting('t.bank')) -> 'operator' ->> 'company_number' = 'OP123456', 'with the company');
select tests.ok(public.visitor_track_record(current_setting('t.bank'))::text !~* 'secret street|52000|2025-02-14|rate|email|operator_id|Alice', 'and nothing else');
reset role;
delete from public.member_roles where user_id = '00000000-0000-0000-0000-0000000000c3' and role = 'operator';
set local role anon;
select tests.ok(public.visitor_track_record(current_setting('t.bank')) is null, 'only while they are an operator');
reset role;
insert into public.member_roles (user_id, role) values ('00000000-0000-0000-0000-0000000000c3', 'operator');
select tests.throws('update public.track_record_shares set for_visitors = false, revoked_at = now() where for_visitors', 'the choice is fixed', '42501');
update public.platform_switches set enabled = false where key = 'public_track_records';
set local role anon;
select tests.ok(public.visitor_track_record(current_setting('t.bank')) is null, 'switching off closes links already made');
reset role;
update public.platform_switches set enabled = true where key = 'public_track_records';
update public.track_record_shares set revoked_at = now() where for_visitors;
set local role anon;
select tests.ok(public.visitor_track_record(current_setting('t.bank')) is null, 'and so does the operator');
