-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- The audit log cannot be changed by members, staff, server code or even the table owner.
-- Table owner / migration role (what a misconfigured app connecting as postgres would use).
select tests.throws('update public.audit_log set reason = ''edited''', 'owner cannot update', '42501');
select tests.throws('delete from public.audit_log', 'owner cannot delete', '42501');
select tests.throws('truncate public.audit_log', 'owner cannot truncate', '42501');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select tests.throws('update public.audit_log set reason = ''edited''', 'authenticated cannot update', '42501');
select tests.throws('delete from public.audit_log', 'authenticated cannot delete', '42501');
select tests.throws('truncate public.audit_log', 'authenticated cannot truncate', '42501');
select tests.throws('insert into public.audit_log (actor_id, action) values (''00000000-0000-0000-0000-0000000000b2'', ''forged'')', 'authenticated cannot insert directly', '42501');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d4';
select tests.throws('update public.audit_log set reason = ''edited''', 'authenticated cannot update', '42501');
select tests.throws('delete from public.audit_log', 'authenticated cannot delete', '42501');
select tests.throws('truncate public.audit_log', 'authenticated cannot truncate', '42501');
select tests.throws('insert into public.audit_log (actor_id, action) values (''00000000-0000-0000-0000-0000000000b2'', ''forged'')', 'authenticated cannot insert directly', '42501');
reset role;
set local role service_role;
select tests.throws('update public.audit_log set reason = ''edited''', 'service_role cannot update', '42501');
select tests.throws('delete from public.audit_log', 'service_role cannot delete', '42501');
select tests.throws('truncate public.audit_log', 'service_role cannot truncate', '42501');
select tests.throws('insert into public.audit_log (action) values (''forged'')', 'service_role cannot insert directly', '42501');
reset role;
select tests.ok((select count(*) from public.audit_log where action = 'seed' and reason = 'test data loaded') = 1, 'seed row intact');
-- Privileges: nobody but the owner holds UPDATE/DELETE/TRUNCATE.
select tests.ok(not has_table_privilege('authenticated', 'public.audit_log', 'UPDATE,DELETE,TRUNCATE,INSERT'), 'authenticated has no write privileges');
select tests.ok(not has_table_privilege('service_role', 'public.audit_log', 'UPDATE,DELETE,TRUNCATE,INSERT'), 'service_role has no write privileges');
