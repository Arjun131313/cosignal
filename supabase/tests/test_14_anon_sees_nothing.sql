-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- Signed-out visitors (anon) can see and do nothing.
set local role anon;
select tests.throws('select * from public.profiles', 'anon cannot select profiles', '42501');
select tests.throws('select * from public.member_roles', 'anon cannot select member_roles', '42501');
select tests.throws('select * from public.staff_roles', 'anon cannot select staff_roles', '42501');
select tests.throws('select * from public.companies', 'anon cannot select companies', '42501');
select tests.throws('select * from public.company_officers', 'anon cannot select company_officers', '42501');
select tests.throws('select * from public.verification_checks', 'anon cannot select verification_checks', '42501');
select tests.throws('select * from public.audit_log', 'anon cannot select audit_log', '42501');
select tests.throws('select * from public.operator_public_profiles', 'anon cannot select operator_public_profiles', '42501');
select tests.throws('select public.log_event(''x'', null, null)', 'anon cannot log events', '42501');
select tests.throws('select public.is_staff()', 'anon cannot call is_staff', '42501');
select tests.throws('select public.has_role(''investor'')', 'anon cannot call has_role', '42501');
select tests.throws('select * from public.operator_public_profiles_rows()', 'anon cannot call directory function', '42501');
select tests.throws('insert into public.companies (owner_id, company_number, name, status, source) values (''00000000-0000-0000-0000-0000000000a1'', ''AN000001'', ''x'', ''active'', ''fixture'')', 'anon cannot insert companies', '42501');
reset role;
-- Belt and braces: anon holds no privileges on any public table or view.
select tests.ok(not exists (
  select 1 from information_schema.role_table_grants
  where grantee = 'anon' and table_schema = 'public'), 'anon has no table grants');
