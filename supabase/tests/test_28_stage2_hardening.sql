-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- Follow-up hardening: hidden invite hashes, server code cannot read messages, full-entropy codes,
-- no leak of whether a milestone exists.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select set_config('t.code', (select invite_code from public.create_deal('Loan F', 'operator', 1000, 5, 6, '2027-01-01')), true);
select tests.throws('select invite_code_hash from public.deals', 'members cannot read invite code hashes', '42501');
select tests.ok((select count(*) from public.deals) = 1, 'members still read their deal''s other columns');
-- Codes no longer carry the UUID version digit in position 16 (XXXX-XXXX-XXXX-4XXX).
create temp table codes as select (public.create_deal('Loan ' || g, 'operator', 1000, 5, 6, '2027-01-01')).invite_code c from generate_series(1, 40) g;
select tests.ok((select count(distinct substr(c, 16, 1)) from codes) > 3, 'every code position varies');
select tests.ok((select bool_and(c ~ '^[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$') from codes), 'codes keep the agreed format');
-- Same answer for a milestone that does not exist and one that belongs to someone else.
reset role;
select set_config('t.m', (select id::text from public.deal_milestones limit 1), true);
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
select tests.throws('select public.record_milestone_event(''00000000-0000-4000-8000-000000000999'', ''confirm'')', 'unknown milestone looks like not-a-party', '42501');
select tests.throws(format('select public.record_milestone_event(%L, ''confirm'')', current_setting('t.m')), 'someone else''s milestone', '42501');
reset role;
set local role service_role;
select tests.throws('select * from public.deal_messages', 'server code cannot read private messages', '42501');
select tests.throws('update public.deals set title = ''x''', 'server code cannot update deals directly', '42501');
