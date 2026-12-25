-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- A code from a letter shows an operator can open the company's post; insolvency history stays after unlinking.
create function pg_temp.act(who text, aal text default 'aal2') returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000' || who, true),
         set_config('request.jwt.claims', '{"aal":"' || aal || '"}', true) $$;
grant execute on function pg_temp.act(text, text) to public;
\set olivia '00000000-0000-0000-0000-0000000000c3'
\set co '00000000-0000-0000-0000-00000000c0c0'

set local role authenticated;
select pg_temp.act('c3');
select tests.throws(format('select public.ask_company_letter(%L)', :'co'), 'no letter without an address', '22023');
reset role;
update public.companies set registered_address = '{"address_line_1":"1 Example Quay","postal_code":"ZZ1 1ZZ"}' where id = :'co';
set local role authenticated;
select pg_temp.act('a1', 'aal1');
select tests.throws(format('select public.ask_company_letter(%L)', :'co'), 'only for your own company', 'P0002');
select pg_temp.act('c3', 'aal1');
select tests.throws(format('select public.ask_company_letter(%L)', :'co'), 'needs two-step sign-in', '42501');
select pg_temp.act('c3');
select public.ask_company_letter(:'co');
select tests.throws(format('select public.ask_company_letter(%L)', :'co'), 'one letter at a time', '22023');
select tests.throws('select * from public.company_letters', 'nobody reads the table', '42501');
select set_config('t.l', (select id::text from public.my_company_letters()), true);
select tests.throws(format('select public.use_company_code(%L, ''x'')', current_setting('t.l')), 'no code before it is posted', '22023');
select tests.throws(format('select public.write_company_letter(%L)', current_setting('t.l')), 'members cannot make a code', '42501');
select tests.throws('select * from public.company_letter_queue()', 'or see the queue', '42501');
select tests.throws(format('select public.staff_unlink_company(%L, ''OP123456'', ''because I say so'')', :'olivia'), 'or unlink a company', '42501');

select pg_temp.act('e5');
select tests.ok((select director_match and status = 'asked' from public.company_letter_queue()), 'staff see it with the name hint');
select set_config('t.old', public.write_company_letter(current_setting('t.l')::uuid), true);
select set_config('t.code', public.write_company_letter(current_setting('t.l')::uuid), true);
select tests.throws(format('select public.staff_unlink_company(%L, ''OP123456'', ''reviewers may not do this'')', :'olivia'), 'reviewers cannot unlink', '42501');

select pg_temp.act('c3');
select tests.ok(public.use_company_code(current_setting('t.l')::uuid, current_setting('t.old')) = 'wrong', 'a new letter ends the old code');
select tests.ok((select tries_left from public.my_company_letters()) = 4, 'a wrong try is counted');
select tests.ok((select proven_at is null from public.operator_company_facts(:'olivia')), 'not proven yet');
reset role;
update public.company_letters set posted_at = now() - interval '31 days';
set local role authenticated;
select tests.ok(public.use_company_code(current_setting('t.l')::uuid, current_setting('t.code')) = 'expired', 'a code lasts 30 days');
reset role;
update public.company_letters set posted_at = now();
set local role authenticated;
select tests.ok(public.use_company_code(current_setting('t.l')::uuid, lower(current_setting('t.code'))) = 'ok', 'the right code works, in any case');
select tests.throws(format('select public.use_company_code(%L, %L)', current_setting('t.l'), current_setting('t.code')), 'once', '22023');
reset role;
update public.platform_switches set enabled = true where key = 'listings';
select tests.approve('00000000-0000-0000-0000-0000000000a1', 'investor'), tests.approve('00000000-0000-0000-0000-0000000000c3', 'operator');
set local role authenticated;
select pg_temp.act('a1', 'aal1');
select tests.ok((select linked and proven_at is not null and director_match from public.operator_company_facts(:'olivia')), 'other members see that and when');

-- Unlinking hides nothing that matters
reset role;
update public.companies set has_insolvency_history = true where id = :'co';
delete from public.companies where id = :'co';
set local role authenticated;
select tests.ok((select count(*) from public.operator_company_facts(:'olivia')) = 0, 'not discoverable until the business is checked again');
reset role;
select tests.approve(:'olivia', 'operator');
set local role authenticated;
select tests.ok((select not linked and had_insolvency and company_name = 'Olivia Homes Ltd' from public.operator_company_facts(:'olivia')), 'insolvency history stays on the profile');
select pg_temp.act('c3');
select tests.ok((public.export_my_data() -> 'unlinked_companies' -> 0 ->> 'insolvency_history') = 'true', 'and is in their copy');

-- The wrong person linked it: an administrator frees it
select pg_temp.act('d4');
select tests.ok(jsonb_array_length(public.staff_member(:'olivia') -> 'old_companies') = 1, 'staff see old companies');
select public.staff_unlink_company(:'olivia', 'OP123456', 'Linked by the wrong person (fictional).');
select tests.ok(tests.count_rows(format('select 1 from public.operator_company_facts(%L)', :'olivia')) = 0, 'nothing is left on the profile');
select tests.throws(format('select public.staff_unlink_company(%L, ''OP123456'', ''A second time (fictional).'')', :'olivia'), 'only once', 'P0002');
reset role;
insert into public.companies (owner_id, company_number, name, status, source) values ('00000000-0000-0000-0000-0000000000a1', 'OP123456', 'Olivia Homes Ltd', 'active', 'fixture');

-- Five wrong tries end a letter, and three letters in 90 days is the limit
insert into public.companies (id, owner_id, company_number, name, status, source, registered_address) values ('00000000-0000-0000-0000-00000000c0c1', :'olivia', 'OP000002', 'Second Ltd', 'active', 'fixture', '{"postal_code":"ZZ1 1ZZ"}');
set local role authenticated;
select pg_temp.act('c3');
select public.ask_company_letter('00000000-0000-0000-0000-00000000c0c1');
select set_config('t.l', (select id::text from public.my_company_letters()), true);
select pg_temp.act('e5');
select set_config('t.code', public.write_company_letter(current_setting('t.l')::uuid), true);
select pg_temp.act('c3');
select public.use_company_code(current_setting('t.l')::uuid, 'nope') from generate_series(1, 5);
select tests.ok(public.use_company_code(current_setting('t.l')::uuid, current_setting('t.code')) = 'too_many', 'even the right code, after five wrong');
select pg_temp.act('e5');
select public.refuse_company_letter(current_setting('t.l')::uuid, 'The letter came back unopened (fictional).');
select pg_temp.act('c3');
select tests.ok((select status = 'refused' and reason like 'The letter came back%' from public.my_company_letters()), 'the operator is told why');
select public.ask_company_letter('00000000-0000-0000-0000-00000000c0c1');
select pg_temp.act('e5');
select public.refuse_company_letter((select id from public.company_letter_queue()), 'Refused again for the test (fictional).');
select pg_temp.act('c3');
select tests.throws('select public.ask_company_letter(''00000000-0000-0000-0000-00000000c0c1'')', 'three letters in 90 days', '22023');

-- A mistaken link with no loans and no proof leaves nothing behind
reset role;
update public.companies set has_insolvency_history = true where id = '00000000-0000-0000-0000-00000000c0c1';
delete from public.companies where id = '00000000-0000-0000-0000-00000000c0c1';
select tests.ok(not exists (select 1 from public.company_history where owner_id = :'olivia'), 'an unproven mistake is not held against anyone');
