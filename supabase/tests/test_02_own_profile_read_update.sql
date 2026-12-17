-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- A member can read and update their own profile; updated_at moves.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select tests.ok(tests.count_rows('select * from public.profiles where id = ''00000000-0000-0000-0000-0000000000a1''') = 1, 'alice reads own profile');
select tests.ok((select country from public.profiles where id = '00000000-0000-0000-0000-0000000000a1') = 'GB', 'alice reads own private column (country)');
select tests.ok(tests.affected('update public.profiles set location = ''York'', bio = ''Updated'' where id = ''00000000-0000-0000-0000-0000000000a1''') = 1, 'alice updates own profile');
select tests.ok((select location from public.profiles where id = '00000000-0000-0000-0000-0000000000a1') = 'York', 'update persisted');
-- An upsert-style update that resends unchanged id/phone_verified/created_at is allowed.
select tests.ok(tests.affected('update public.profiles set id = id, phone_verified = phone_verified, created_at = created_at, full_name = ''Alice I.'' where id = ''00000000-0000-0000-0000-0000000000a1''') = 1, 'resending unchanged guarded columns is allowed');
reset role;
select tests.ok((select updated_at > created_at or updated_at = now() from public.profiles where id = '00000000-0000-0000-0000-0000000000a1'), 'updated_at refreshed');
