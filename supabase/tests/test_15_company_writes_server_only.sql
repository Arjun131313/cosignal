-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- Companies: any member reads; only the owner may delete (unlink) their own
-- company. Nobody but server code (service_role) may insert or update, so an
-- operator cannot clear Companies House flags shown on their public profile.
set local role service_role;
update public.companies set has_insolvency_history = true, accounts_overdue = true, has_charges = true
  where company_number = 'OP123456';

-- Another member (alice): reads, but cannot insert, update or delete.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select tests.ok(tests.count_rows('select * from public.companies') = 0, 'alice cannot read olivia''s company row directly (only via operator view)');
select tests.throws('update public.companies set name = ''Hijacked'' where company_number = ''OP123456''', 'alice cannot update it', '42501');
select tests.ok(tests.affected('delete from public.companies where company_number = ''OP123456''') = 0, 'alice cannot delete it');
select tests.throws('insert into public.companies (owner_id, company_number, name, status, source) values (''00000000-0000-0000-0000-0000000000c3'', ''AB000001'', ''Fake'', ''active'', ''fixture'')', 'alice cannot insert a company owned by olivia', '42501');
select tests.throws('insert into public.companies (owner_id, company_number, name, status, source) values (''00000000-0000-0000-0000-0000000000a1'', ''AB000001'', ''Alice Ltd'', ''active'', ''companies_house'')', 'alice cannot insert her own company directly', '42501');

-- The owner (olivia): cannot insert or update, not even her own company.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select tests.throws('insert into public.companies (owner_id, company_number, name, status, source) values (''00000000-0000-0000-0000-0000000000c3'', ''AB000003'', ''Olivia Two Ltd'', ''active'', ''companies_house'')', 'owner cannot insert a company', '42501');
select tests.throws('update public.companies set has_insolvency_history = false where company_number = ''OP123456''', 'owner cannot clear has_insolvency_history', '42501');
select tests.throws('update public.companies set accounts_overdue = false where company_number = ''OP123456''', 'owner cannot clear accounts_overdue', '42501');
select tests.throws('update public.companies set has_charges = false where company_number = ''OP123456''', 'owner cannot clear has_charges', '42501');
select tests.throws('update public.companies set source = ''companies_house'' where company_number = ''OP123456''', 'owner cannot change source', '42501');
select tests.throws('update public.companies set status = ''active'', name = ''Shiny Ltd'' where company_number = ''OP123456''', 'owner cannot update name or status', '42501');
select tests.ok((select has_insolvency_history and accounts_overdue and has_charges and source = 'fixture'
                 from public.companies where company_number = 'OP123456'), 'flags unchanged after owner attempts');
select tests.ok(not has_table_privilege('authenticated', 'public.companies', 'INSERT'), 'authenticated has no INSERT grant on companies');
select tests.ok(not has_table_privilege('authenticated', 'public.companies', 'UPDATE'), 'authenticated has no UPDATE grant on companies');

-- Server code (service_role) inserts and updates after a Companies House check.
set local role service_role;
insert into public.companies (owner_id, company_number, name, status, source) values ('00000000-0000-0000-0000-0000000000a1', 'AB000001', 'Alice Ltd', 'active', 'companies_house');
select tests.ok(tests.count_rows('select * from public.companies where owner_id = ''00000000-0000-0000-0000-0000000000a1''') = 1, 'service_role inserts a company');
select tests.ok(tests.affected('update public.companies set status = ''dissolved'', checked_at = now() where company_number = ''AB000001''') = 1, 'service_role updates a company');
select tests.throws('insert into public.companies (owner_id, company_number, name, status, source) values (''00000000-0000-0000-0000-0000000000a1'', ''AB000002'', ''x'', ''active'', ''manual'')', 'source must be companies_house or fixture', '23514');

-- Owner can delete (unlink) only their own company; officers cascade.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select tests.ok(tests.affected('delete from public.companies where company_number = ''AB000001''') = 0, 'owner cannot delete another''s company');
select tests.ok(tests.affected('delete from public.companies where company_number = ''OP123456''') = 1, 'owner deletes own company');
reset role;
select tests.ok(not exists (select 1 from public.company_officers where company_id = '00000000-0000-0000-0000-00000000c0c0'), 'officers removed with company');
select tests.ok(exists (select 1 from public.companies where company_number = 'AB000001'), 'other member''s company untouched');
