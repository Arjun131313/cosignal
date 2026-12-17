-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- log_event records the signed-in user as the actor.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
select public.log_event('profile.updated', 'profiles:00000000-0000-0000-0000-0000000000b2', 'changed bio');
reset role;
select tests.ok((select actor_id from public.audit_log where action = 'profile.updated') = '00000000-0000-0000-0000-0000000000b2', 'actor is bob');
select tests.ok((select target = 'profiles:00000000-0000-0000-0000-0000000000b2' and reason = 'changed bio' and created_at is not null
                 from public.audit_log where action = 'profile.updated'), 'target, reason and time recorded');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
select tests.throws('select public.log_event('''', null, null)', 'empty action rejected');
select tests.ok(tests.count_rows('select * from public.audit_log') = 0, 'members cannot read the audit log');
-- log_event runs with a fixed, empty search_path.
reset role;
select tests.ok((select proconfig @> array['search_path=""'] from pg_proc where oid = 'public.log_event(text,text,text)'::regprocedure), 'log_event pins search_path');
select tests.ok((select prosecdef from pg_proc where oid = 'public.log_event(text,text,text)'::regprocedure), 'log_event is security definer');
