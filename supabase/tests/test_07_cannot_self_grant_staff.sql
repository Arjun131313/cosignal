-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- A member can never grant themselves (or anyone) a staff role.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select tests.throws('insert into public.staff_roles (user_id, role) values (''00000000-0000-0000-0000-0000000000a1'', ''admin'')', 'cannot self-grant admin', '42501');
select tests.throws('insert into public.staff_roles (user_id, role) values (''00000000-0000-0000-0000-0000000000f6'', ''reviewer'')', 'cannot grant staff to others', '42501');
select tests.throws('insert into public.member_roles (user_id, role) values (''00000000-0000-0000-0000-0000000000a1'', ''admin'')', 'cannot sneak admin in via member_roles');
select tests.ok(not public.is_staff(), 'alice is not staff');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d4';
-- Even staff cannot change staff roles through the API; only server code can.
select tests.throws('update public.staff_roles set role = ''admin'' where user_id = ''00000000-0000-0000-0000-0000000000e5''', 'staff cannot edit staff roles', '42501');
select tests.throws('delete from public.staff_roles where user_id = ''00000000-0000-0000-0000-0000000000e5''', 'staff cannot delete staff roles', '42501');
select tests.throws('insert into public.staff_roles (user_id, role) values (''00000000-0000-0000-0000-0000000000f6'', ''reviewer'')', 'staff cannot grant staff roles', '42501');
select tests.ok(tests.count_rows('select * from public.staff_roles where user_id = ''00000000-0000-0000-0000-0000000000d4''') = 1, 'sam reads own staff row');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e5';
select tests.ok((select role from public.staff_roles where user_id = '00000000-0000-0000-0000-0000000000e5') = 'reviewer', 'rita reads own staff row');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select tests.ok(tests.count_rows('select * from public.staff_roles') = 0, 'members see no staff rows');
