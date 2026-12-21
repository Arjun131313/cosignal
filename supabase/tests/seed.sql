-- LOCAL TESTING ONLY. NOT DEPLOYED.
-- Fictional people used by the tests. Run once as the database owner after the
-- migration; each test file then runs inside a transaction that is rolled back.
--
--   alice  ...00a1  investor
--   bob    ...00b2  investor
--   olivia ...00c3  operator, owns company OP123456
--   sam    ...00d4  staff admin
--   rita   ...00e5  staff reviewer
--   nina   ...00f6  signed up, no roles yet
-- The test people below did not come by invitation; test_36 covers invitations.
update public.platform_switches set enabled = true where key = 'open_sign_up';

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'alice@example.test',  '{"full_name":"Alice Investor"}'),
  ('00000000-0000-0000-0000-0000000000b2', 'bob@example.test',    '{"full_name":"Bob Investor"}'),
  ('00000000-0000-0000-0000-0000000000c3', 'olivia@example.test', '{"full_name":"Olivia Operator"}'),
  ('00000000-0000-0000-0000-0000000000d4', 'sam@example.test',    '{"full_name":"Sam Admin"}'),
  ('00000000-0000-0000-0000-0000000000e5', 'rita@example.test',   '{"full_name":"Rita Reviewer"}'),
  ('00000000-0000-0000-0000-0000000000f6', 'nina@example.test',   null);

update public.profiles set country = 'GB', location = 'Leeds', bio = 'Private investor.'
  where id = '00000000-0000-0000-0000-0000000000a1';
update public.profiles set country = 'GB', location = 'Bristol'
  where id = '00000000-0000-0000-0000-0000000000b2';
update public.profiles set country = 'GB', location = 'Manchester', bio = 'HMO operator.', phone_verified = true
  where id = '00000000-0000-0000-0000-0000000000c3';

insert into public.member_roles (user_id, role) values
  ('00000000-0000-0000-0000-0000000000a1', 'investor'),
  ('00000000-0000-0000-0000-0000000000b2', 'investor'),
  ('00000000-0000-0000-0000-0000000000c3', 'operator');

insert into public.staff_roles (user_id, role) values
  ('00000000-0000-0000-0000-0000000000d4', 'admin'),
  ('00000000-0000-0000-0000-0000000000e5', 'reviewer');

insert into public.companies (id, owner_id, company_number, name, status, incorporated_on,
                              has_insolvency_history, accounts_overdue, source)
values ('00000000-0000-0000-0000-00000000c0c0', '00000000-0000-0000-0000-0000000000c3',
        'OP123456', 'Olivia Homes Ltd', 'active', '2019-04-01', false, false, 'fixture');

insert into public.company_officers (company_id, name, officer_role, appointed_on, matches_owner)
values ('00000000-0000-0000-0000-00000000c0c0', 'OPERATOR, Olivia', 'director', '2019-04-01', true);

insert into public.verification_checks (user_id, kind, status, provider, provider_ref, checked_at) values
  ('00000000-0000-0000-0000-0000000000a1', 'identity', 'passed', 'fixture-idv', 'ALICE-REF',  now()),
  ('00000000-0000-0000-0000-0000000000b2', 'identity', 'passed', 'fixture-idv', 'BOB-REF',    now()),
  ('00000000-0000-0000-0000-0000000000c3', 'identity', 'passed', 'fixture-idv', 'OLIVIA-REF', now());

select public.write_audit('seed', 'fixtures', 'test data loaded');
