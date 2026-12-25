-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- An approved investor sees approved operators via operator_public_profiles, with safe columns only (test_62: nobody else does).
-- approved, with real listings switched on
update public.platform_switches set enabled = true where key = 'listings';
select tests.approve('00000000-0000-0000-0000-0000000000a1', 'investor'), tests.approve('00000000-0000-0000-0000-0000000000c3', 'operator');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select tests.ok(tests.count_rows('select * from public.operator_public_profiles') = 1, 'alice sees exactly one operator row');
select tests.ok((select full_name = 'Olivia Operator' and location = 'Manchester' and bio = 'HMO operator.'
                        and company_name = 'Olivia Homes Ltd' and company_number = 'OP123456'
                        and company_status = 'active' and has_insolvency_history = false and accounts_overdue = false
                 from public.operator_public_profiles where id = '00000000-0000-0000-0000-0000000000c3'), 'operator row has expected values');
select tests.ok(not exists (select 1 from public.operator_public_profiles where id in ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b2')), 'investors are not listed');
-- New operator without a company still appears, with null company columns.
insert into public.member_roles (user_id, role) values ('00000000-0000-0000-0000-0000000000a1', 'operator');
select tests.ok((select company_number is null from public.operator_public_profiles where id = '00000000-0000-0000-0000-0000000000a1'), 'operator without company listed with null company');
reset role;
-- The view exposes exactly these columns and nothing else.
select tests.ok(
  (select array_agg(column_name::text order by ordinal_position) from information_schema.columns
    where table_schema = 'public' and table_name = 'operator_public_profiles')
  = array['id','full_name','location','bio','company_name','company_number','company_status','has_insolvency_history','accounts_overdue','company_source','company_checked_at','business_type','trading_name','trading_since','business_saved_at'],
  'view exposes only the agreed columns');
select tests.ok((select 'security_invoker=true' = any(reloptions) from pg_class where oid = 'public.operator_public_profiles'::regclass), 'view is security_invoker');
