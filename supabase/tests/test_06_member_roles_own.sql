-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- Members insert and delete only their own member roles, and only investor/operator/builder.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000f6';
insert into public.member_roles (user_id, role) values ('00000000-0000-0000-0000-0000000000f6', 'investor');
insert into public.member_roles (user_id, role) values ('00000000-0000-0000-0000-0000000000f6', 'builder');
select tests.ok(tests.count_rows('select * from public.member_roles') = 2, 'nina sees her two roles only');
select tests.throws('insert into public.member_roles (user_id, role) values (''00000000-0000-0000-0000-0000000000f6'', ''admin'')', 'cannot add role outside the member list (policy)', '42501');
select tests.throws('insert into public.member_roles (user_id, role) values (''00000000-0000-0000-0000-0000000000b2'', ''builder'')', 'cannot add a role for someone else', '42501');
select tests.throws('update public.member_roles set role = ''operator'' where user_id = ''00000000-0000-0000-0000-0000000000f6'' and role = ''builder''', 'no updates to member roles', '42501');
select tests.ok(tests.affected('delete from public.member_roles where user_id = ''00000000-0000-0000-0000-0000000000f6'' and role = ''builder''') = 1, 'nina removes her own role');
select tests.ok(tests.affected('delete from public.member_roles where user_id = ''00000000-0000-0000-0000-0000000000b2''') = 0, 'nina cannot remove bob''s role');
select tests.ok(not public.has_role('builder') and public.has_role('investor'), 'has_role reflects changes');
reset role;
-- The table's CHECK constraint also rejects it, even for server code that bypasses RLS.
set local role service_role;
select tests.throws('insert into public.member_roles (user_id, role) values (''00000000-0000-0000-0000-0000000000f6'', ''admin'')', 'cannot add role outside the member list (constraint)', '23514');
