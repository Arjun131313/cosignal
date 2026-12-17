-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- Profile bio is limited to 2000 characters.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
update public.profiles set bio = repeat('a', 2000) where id = '00000000-0000-0000-0000-0000000000a1';
select tests.throws('update public.profiles set bio = repeat(''a'', 2001) where id = ''00000000-0000-0000-0000-0000000000a1''', 'bio over 2000 chars rejected', '23514');
