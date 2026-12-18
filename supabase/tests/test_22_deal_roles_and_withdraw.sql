-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- You can only start a record on a side you hold the role for; invites can be withdrawn; bad input rejected.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1'; -- alice, investor only
select tests.throws('select public.create_deal(''Loan'', ''operator'', 1000, 5, 6, ''2027-01-01'')', 'investor cannot start a record as operator', '42501');
select tests.throws('select public.create_deal(''Loan'', ''lender'', 1000, 5, 6, ''2027-01-01'')', 'unknown side rejected', '22023');
select tests.throws('select public.create_deal(''x'', ''investor'', 1000, 5, 6, ''2027-01-01'')', 'title too short', '22023');
select tests.throws('select public.create_deal(''Loan'', ''investor'', 0, 5, 6, ''2027-01-01'')', 'zero amount rejected', '22023');
select tests.throws('select public.create_deal(''Loan'', ''investor'', 1000, 101, 6, ''2027-01-01'')', 'rate over 100 rejected', '22023');
select tests.throws('select public.create_deal(''Loan'', ''investor'', 1000, 5, 0, ''2027-01-01'')', 'zero term rejected', '22023');
-- An investor can start the record too; the operator then joins.
select set_config('t.code', (select invite_code from public.create_deal('Development loan', 'investor', 50000, 10, 18, '2027-02-01')), true);
select set_config('t.deal', (select id::text from public.deals limit 1), true);
-- Withdraw: only the creator, only while open.
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
select tests.throws(format('select public.withdraw_deal_invite(%L)', current_setting('t.deal')), 'someone else cannot withdraw', 'P0002');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select public.withdraw_deal_invite(current_setting('t.deal')::uuid);
select tests.ok((select status from public.deals where id = current_setting('t.deal')::uuid) = 'withdrawn', 'invite withdrawn');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select tests.throws(format('select public.accept_deal_invite(%L, 50000, 10, 18, ''2027-02-01'')', current_setting('t.code')), 'withdrawn code no longer works', 'P0002');
-- Accepted deals cannot be withdrawn.
select set_config('t.code2', (select invite_code from public.create_deal('Second loan', 'operator', 30000, 8, 12, '2027-04-01')), true);
select set_config('t.deal2', (select id::text from public.deals where title = 'Second loan'), true);
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
select public.accept_deal_invite(current_setting('t.code2'), 30000, 8, 12, '2027-04-01');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select tests.throws(format('select public.withdraw_deal_invite(%L)', current_setting('t.deal2')), 'accepted deal cannot be withdrawn', 'P0002');
-- Expired codes do not work.
reset role;
select set_config('t.code3', (select invite_code from (select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000c3', true)) s, public.create_deal('Third loan', 'operator', 1000, 1, 1, '2027-01-01')), true);
update public.deals set invite_expires_at = now() - interval '1 minute' where title = 'Third loan';
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select tests.throws(format('select public.accept_deal_invite(%L, 1000, 1, 1, ''2027-01-01'')', current_setting('t.code3')), 'expired code rejected', 'P0002');
