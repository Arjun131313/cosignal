-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- A member cannot change their profile id, phone_verified or created_at, nor insert/delete profiles.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select tests.throws('update public.profiles set id = ''00000000-0000-0000-0000-0000000000f6'' where id = ''00000000-0000-0000-0000-0000000000a1''', 'cannot change profile id', '42501');
select tests.throws('update public.profiles set phone_verified = true where id = ''00000000-0000-0000-0000-0000000000a1''', 'cannot self-verify phone', '42501');
select tests.throws('update public.profiles set created_at = now() - interval ''1 year'' where id = ''00000000-0000-0000-0000-0000000000a1''', 'cannot rewrite created_at', '42501');
select tests.throws('insert into public.profiles (id) values (''33333333-3333-3333-3333-333333333333'')', 'cannot insert profiles directly', '42501');
select tests.throws('delete from public.profiles where id = ''00000000-0000-0000-0000-0000000000a1''', 'cannot delete profiles directly', '42501');
