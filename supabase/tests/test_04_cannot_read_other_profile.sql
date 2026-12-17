-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- A member cannot read or update another member's profile row.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select tests.ok(tests.count_rows('select * from public.profiles where id = ''00000000-0000-0000-0000-0000000000b2''') = 0, 'alice cannot read bob (another investor)');
select tests.ok(tests.count_rows('select * from public.profiles where id = ''00000000-0000-0000-0000-0000000000c3''') = 0, 'alice cannot read olivia''s raw profile row (country etc.)');
select tests.ok(tests.count_rows('select * from public.profiles') = 1, 'alice sees only her own profile');
select tests.ok(tests.affected('update public.profiles set bio = ''hacked'' where id = ''00000000-0000-0000-0000-0000000000b2''') = 0, 'alice cannot update bob');
reset role;
select tests.ok((select bio from public.profiles where id = '00000000-0000-0000-0000-0000000000b2') is null, 'bob unchanged');
