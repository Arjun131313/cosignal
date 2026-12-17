-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- company_number must be exactly 8 upper-case letters or digits, and unique.
-- Runs as service_role, the only role allowed to write companies, so the
-- check and unique constraints themselves are what reject bad numbers.
set local role service_role;
select tests.throws('insert into public.companies (owner_id, company_number, name, status, source) values (''00000000-0000-0000-0000-0000000000c3'', ''op123457'', ''x'', ''active'', ''fixture'')', 'rejects company_number "op123457"', '23514');
select tests.throws('insert into public.companies (owner_id, company_number, name, status, source) values (''00000000-0000-0000-0000-0000000000c3'', ''OP12345'', ''x'', ''active'', ''fixture'')', 'rejects company_number "OP12345"', '23514');
select tests.throws('insert into public.companies (owner_id, company_number, name, status, source) values (''00000000-0000-0000-0000-0000000000c3'', ''OP1234567'', ''x'', ''active'', ''fixture'')', 'rejects company_number "OP1234567"', '23514');
select tests.throws('insert into public.companies (owner_id, company_number, name, status, source) values (''00000000-0000-0000-0000-0000000000c3'', ''OP 12345'', ''x'', ''active'', ''fixture'')', 'rejects company_number "OP 12345"', '23514');
select tests.throws('insert into public.companies (owner_id, company_number, name, status, source) values (''00000000-0000-0000-0000-0000000000c3'', ''OP-12345'', ''x'', ''active'', ''fixture'')', 'rejects company_number "OP-12345"', '23514');
select tests.throws('insert into public.companies (owner_id, company_number, name, status, source) values (''00000000-0000-0000-0000-0000000000c3'', '''', ''x'', ''active'', ''fixture'')', 'rejects company_number ""', '23514');
select tests.throws('insert into public.companies (owner_id, company_number, name, status, source) values (''00000000-0000-0000-0000-0000000000c3'', ''OP123456'', ''dup'', ''active'', ''fixture'')', 'rejects duplicate company_number', '23505');
insert into public.companies (owner_id, company_number, name, status, source) values ('00000000-0000-0000-0000-0000000000c3', 'SC123456', 'Scots Ltd', 'active', 'fixture');
insert into public.companies (owner_id, company_number, name, status, source) values ('00000000-0000-0000-0000-0000000000c3', '01234567', 'Digits Ltd', 'active', 'fixture');
select tests.ok(tests.count_rows('select * from public.companies where owner_id = ''00000000-0000-0000-0000-0000000000c3''') = 3, 'valid numbers accepted');
