-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- Members cannot insert, update or delete verification checks (server code only).
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select tests.throws('insert into public.verification_checks (user_id, kind, status, provider) values (''00000000-0000-0000-0000-0000000000a1'', ''identity'', ''passed'', ''me'')', 'member cannot insert own check', '42501');
select tests.throws('update public.verification_checks set status = ''passed'' where user_id = ''00000000-0000-0000-0000-0000000000a1''', 'member cannot update own check', '42501');
select tests.throws('delete from public.verification_checks where user_id = ''00000000-0000-0000-0000-0000000000a1''', 'member cannot delete own check', '42501');
reset role;
set local role service_role;
insert into public.verification_checks (user_id, kind, status, provider) values ('00000000-0000-0000-0000-0000000000a1', 'proof_of_funds', 'pending', 'fixture-pof');
select tests.ok(tests.count_rows('select * from public.verification_checks where user_id = ''00000000-0000-0000-0000-0000000000a1''') = 2, 'service_role can write checks');
