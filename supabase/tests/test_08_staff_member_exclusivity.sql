-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- Staff and member roles never coexist on one login, whichever is added first (enforced even for server code).
set local role service_role;
select tests.throws('insert into public.staff_roles (user_id, role) values (''00000000-0000-0000-0000-0000000000a1'', ''reviewer'')', 'member cannot be made staff', '42501');
select tests.throws('insert into public.member_roles (user_id, role) values (''00000000-0000-0000-0000-0000000000d4'', ''investor'')', 'staff cannot be given member role', '42501');
select tests.throws('update public.staff_roles set user_id = ''00000000-0000-0000-0000-0000000000a1'' where user_id = ''00000000-0000-0000-0000-0000000000e5''', 'cannot move staff row onto a member', '42501');
-- A clean login can become staff.
insert into public.staff_roles (user_id, role) values ('00000000-0000-0000-0000-0000000000f6', 'reviewer');
reset role;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d4';
select tests.throws('insert into public.member_roles (user_id, role) values (''00000000-0000-0000-0000-0000000000d4'', ''investor'')', 'staff cannot add a member role to themselves', '42501');
