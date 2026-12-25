-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- An operator's loan record on their profile, the record filter, and counts for comparing.
create function pg_temp.act(who text, aal text default 'aal2') returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000' || who, true),
         set_config('request.jwt.claims', '{"aal":"' || aal || '"}', true) $$;
create function pg_temp.loan(name text, start date, months int) returns uuid language plpgsql as $$
declare code text; d uuid;
begin
  perform pg_temp.act('c3');
  select invite_code into code from public.create_deal(name, 'operator', 52000, 9, months, start);
  perform pg_temp.act('b2', 'aal1');
  d := public.accept_deal_invite(code, 52000, 9, months, start);
  perform tests.confirm_funds(d);
  return d;
end $$;
create function pg_temp.found(what text) returns bigint language sql as $$ select count(*) from public.search_operators(p_record => what) $$;
grant execute on all functions in schema pg_temp to public;
\set ALICE '00000000-0000-0000-0000-0000000000a1'
\set BEN '00000000-0000-0000-0000-0000000000b2'
\set OLIVIA '00000000-0000-0000-0000-0000000000c3'
update public.platform_switches set enabled = true where key in ('listings', 'introductions', 'verification');
insert into public.member_roles (user_id, role) values (:'BEN', 'investor') on conflict do nothing;
select tests.approve(:'OLIVIA', 'operator');
select tests.approve(:'ALICE', 'investor');
set local role authenticated;
select pg_temp.act('a1', 'aal1');
select tests.ok((select loans = 0 and confirmed = 0 and overdue = 0 and past_loans = 0 from public.operator_records(array[:'OLIVIA'::uuid])), 'an empty record counts nothing');
select tests.ok(pg_temp.found('any') = 1 and pg_temp.found('no_problems') = 0, 'and is never called a clean one');
reset role;
delete from public.member_applications where user_id = :'ALICE';
set local role authenticated;
select set_config('t.d', pg_temp.loan('Secret loan name', current_date - 100, 12)::text, true);

-- Nobody sees it before approval, and a lender who is not approved has only their own loan page.
select pg_temp.act('a1', 'aal1');
select tests.ok(not exists (select 1 from public.operator_loan_record(:'OLIVIA')), 'nothing before approval');
select tests.ok(not exists (select 1 from public.operator_records(array[:'OLIVIA'::uuid])), 'nor any counts');
select tests.throws('select public.rounded_track_record(''00000000-0000-0000-0000-0000000000c3'')', 'the unchecked function is closed', '42501');
select tests.throws('select public.record_counts(''00000000-0000-0000-0000-0000000000c3'')', 'and so are the raw counts', '42501');
select pg_temp.act('b2', 'aal1');
select tests.ok(not exists (select 1 from public.operator_loan_record(:'OLIVIA')), 'nor for a lender who is not approved');
reset role;
select tests.approve(:'ALICE', 'investor');
set local role authenticated;

select pg_temp.act('a1', 'aal1');
select tests.ok((select count(*) = 1 and bool_and(amount_pounds = 50000 and extract(day from start_month) = 1 and basis = 'both' and outcome = 'outstanding') from public.operator_loan_record(:'OLIVIA')), 'approved: rounded, by month');
select tests.ok(not exists (select 1 from public.operator_loan_record(:'OLIVIA') r where to_jsonb(r)::text like '%Secret%' or to_jsonb(r)::text like '%b2"%'), 'no loan name or lender');
select tests.ok((select loans = 1 and confirmed = 1 and on_time = 0 and overdue = 0 and reviews = 0 and rating is null from public.operator_records(array[:'OLIVIA'::uuid, :'OLIVIA'::uuid])), 'counted once');
select tests.ok(pg_temp.found('any') = 1 and pg_temp.found(null) = 1 and pg_temp.found('confirmed') = 1 and pg_temp.found('repaid') = 0 and pg_temp.found('no_problems') = 1, 'filters');
select tests.throws('select * from public.search_operators(p_record => ''best'')', 'no other filter', '22023');

-- An early repayment on time counts. A delay then ends "no problems" for good.
select pg_temp.act('c3');
select public.record_milestone_event((select id from public.deal_milestones where deal_id = current_setting('t.d')::uuid and pos = 9), 'confirm');
select pg_temp.act('b2', 'aal1');
select public.record_milestone_event((select id from public.deal_milestones where deal_id = current_setting('t.d')::uuid and pos = 9), 'confirm');
select pg_temp.act('a1', 'aal1');
select tests.ok(pg_temp.found('repaid') = 1 and (select on_time = 1 from public.operator_records(array[:'OLIVIA'::uuid])), 'repaid on time');
select set_config('t.e', pg_temp.loan('Overdue loan', current_date - 400, 12)::text, true);
select pg_temp.act('a1', 'aal1');
select tests.ok(pg_temp.found('no_problems') = 0 and (select overdue = 1 and loans = 2 from public.operator_records(array[:'OLIVIA'::uuid])), 'a missed date shows');
select tests.ok((select bool_and(repeat_lenders = 1) from public.operator_loan_record(:'OLIVIA')), 'a repeat lender, as a number only');

-- A past loan that was not repaid counts as a problem, and shows apart.
select pg_temp.act('c3');
select count(*) from public.add_past_loans('Lender A', jsonb_build_array(jsonb_build_object('title', 'Old terrace', 'amount', 21000, 'start_on', '2024-01-10', 'due_on', '2025-01-10', 'outcome', 'not_repaid')));
select tests.ok((select count(*) from public.operator_loan_record(:'OLIVIA')) = 2, 'she sees what others see');
select tests.ok(not exists (select 1 from public.operator_records(array[:'OLIVIA'::uuid])), 'operators are not given lists to compare');
select pg_temp.act('a1', 'aal1');
select tests.ok((select past_loans = 1 and past_not_repaid = 0 and past_waiting = 1 and loans = 2 from public.operator_records(array[:'OLIVIA'::uuid])), 'the past loan counts apart, waiting for the lender');
select tests.ok((select amount_pounds = 20000 and result is null and state = 'self_reported' from public.operator_past_loans(:'OLIVIA')), 'what the operator said waits, even before the code is opened');
select pg_temp.act('c3');
select tests.ok((select result = 'not_repaid' from public.operator_past_loans(:'OLIVIA')), 'she sees her own answer');
reset role;
-- The lender joins, and is still asked first.
update public.past_loan_groups set investor_id = :'ALICE' where operator_id = :'OLIVIA';
set local role authenticated;
select pg_temp.act('a1', 'aal1');
select tests.ok((select result is null from public.operator_past_loans(:'OLIVIA')) and (select past_not_repaid = 0 and past_waiting = 1 from public.operator_records(array[:'OLIVIA'::uuid])), 'the lender is asked first');
reset role;
insert into public.past_loan_answers (loan_id, side, outcome) select l.id, 'investor', 'not_repaid' from public.past_loans l;
set local role authenticated;
select pg_temp.act('a1', 'aal1');
select tests.ok((select result = 'not_repaid' from public.operator_past_loans(:'OLIVIA')) and (select past_not_repaid = 1 and past_waiting = 0 from public.operator_records(array[:'OLIVIA'::uuid])), 'then everybody sees it');
reset role;

-- The operator closes the door on nobody: a block or lost approval ends it.
insert into public.member_blocks (blocker_id, blocked_id, label) values (:'OLIVIA', :'ALICE', 'An investor');
set local role authenticated;
select pg_temp.act('a1', 'aal1');
select tests.ok(not exists (select 1 from public.operator_loan_record(:'OLIVIA')) and not exists (select 1 from public.operator_past_loans(:'OLIVIA')) and pg_temp.found('any') = 0, 'blocked: nothing');
reset role;
set local role anon;
select tests.throws('select * from public.operator_loan_record(''00000000-0000-0000-0000-0000000000c3'')', 'a visitor cannot ask', '42501');
reset role;
