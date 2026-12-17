-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- Members see only their own verification checks.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select tests.ok(tests.count_rows('select * from public.verification_checks') = 1, 'alice sees exactly one check');
select tests.ok((select provider_ref from public.verification_checks) = 'ALICE-REF', 'and it is hers');
select tests.ok(tests.count_rows('select * from public.verification_checks where user_id in (''00000000-0000-0000-0000-0000000000b2'', ''00000000-0000-0000-0000-0000000000c3'')') = 0, 'cannot read bob''s or olivia''s checks');
