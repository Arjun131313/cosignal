-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- Company officers follow their company: members read only. Inserts, updates
-- and deletes come from server code (service_role); officers are removed with
-- their company when its owner unlinks it.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select tests.ok(tests.count_rows('select * from public.company_officers') = 0, 'alice cannot read officers of olivia''s company (company rows are owner-only)');
select tests.throws('insert into public.company_officers (company_id, name, officer_role) values (''00000000-0000-0000-0000-00000000c0c0'', ''Fake'', ''director'')', 'alice cannot add officers to olivia''s company', '42501');
select tests.throws('update public.company_officers set matches_owner = false', 'alice cannot update officers', '42501');
select tests.throws('delete from public.company_officers', 'alice cannot delete officers', '42501');

-- The owner cannot write officers either (e.g. flip matches_owner).
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select tests.throws('insert into public.company_officers (company_id, name, officer_role) values (''00000000-0000-0000-0000-00000000c0c0'', ''PARTNER, Pat'', ''secretary'')', 'owner cannot insert officers', '42501');
select tests.throws('update public.company_officers set matches_owner = false', 'owner cannot clear matches_owner', '42501');
select tests.throws('update public.company_officers set resigned_on = current_date', 'owner cannot update officers', '42501');
select tests.throws('update public.company_officers set company_id = null', 'owner cannot orphan an officer', '42501');
select tests.ok((select matches_owner from public.company_officers where company_id = '00000000-0000-0000-0000-00000000c0c0'), 'matches_owner unchanged');
select tests.ok(not has_table_privilege('authenticated', 'public.company_officers', 'INSERT,UPDATE,DELETE'), 'authenticated has no write grants on officers');

-- Server code (service_role) writes officers.
set local role service_role;
insert into public.company_officers (company_id, name, officer_role) values ('00000000-0000-0000-0000-00000000c0c0', 'PARTNER, Pat', 'secretary');
select tests.ok(tests.affected('update public.company_officers set resigned_on = current_date where name = ''PARTNER, Pat''') = 1, 'service_role updates officer');
select tests.ok(tests.affected('delete from public.company_officers where name = ''PARTNER, Pat''') = 1, 'service_role deletes officer');

-- Owner unlinks the company: officers go with it.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select tests.ok(tests.affected('delete from public.companies where id = ''00000000-0000-0000-0000-00000000c0c0''') = 1, 'owner deletes own company');
reset role;
select tests.ok(not exists (select 1 from public.company_officers), 'officers cascade with company');
