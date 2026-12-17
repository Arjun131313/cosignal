-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- Staff (admin and reviewer) can read every table.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d4';
select tests.ok(tests.count_rows('select * from public.profiles') = 6, 'staff reads all profiles');
select tests.ok(tests.count_rows('select * from public.member_roles') = 3, 'staff reads all member roles');
select tests.ok(tests.count_rows('select * from public.staff_roles') = 2, 'staff reads all staff roles');
select tests.ok(tests.count_rows('select * from public.companies') = 1, 'staff reads companies');
select tests.ok(tests.count_rows('select * from public.company_officers') = 1, 'staff reads officers');
select tests.ok(tests.count_rows('select * from public.verification_checks') = 3, 'staff reads all verification checks');
select tests.ok(tests.count_rows('select * from public.audit_log') >= 1, 'staff reads the audit log');
select tests.ok(public.is_staff(), 'is_staff true for staff');
select tests.ok(tests.affected('update public.profiles set bio = ''x'' where id = ''00000000-0000-0000-0000-0000000000a1''') = 0, 'staff read-only on others'' profiles');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e5';
select tests.ok(tests.count_rows('select * from public.profiles') = 6, 'staff reads all profiles');
select tests.ok(tests.count_rows('select * from public.member_roles') = 3, 'staff reads all member roles');
select tests.ok(tests.count_rows('select * from public.staff_roles') = 2, 'staff reads all staff roles');
select tests.ok(tests.count_rows('select * from public.companies') = 1, 'staff reads companies');
select tests.ok(tests.count_rows('select * from public.company_officers') = 1, 'staff reads officers');
select tests.ok(tests.count_rows('select * from public.verification_checks') = 3, 'staff reads all verification checks');
select tests.ok(tests.count_rows('select * from public.audit_log') >= 1, 'staff reads the audit log');
select tests.ok(public.is_staff(), 'is_staff true for staff');
select tests.ok(tests.affected('update public.profiles set bio = ''x'' where id = ''00000000-0000-0000-0000-0000000000a1''') = 0, 'staff read-only on others'' profiles');
