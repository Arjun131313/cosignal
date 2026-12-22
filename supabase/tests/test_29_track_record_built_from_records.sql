-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- The track record comes only from loan records, labels how we know, and shows repayment outcomes.
set local role authenticated;
-- Olivia (operator) records three loans: two accepted by lenders, one never accepted.
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select set_config('t.c1', (select invite_code from public.create_deal('Loan 1 Ash Street', 'operator', 60000, 9.5, 12, '2024-01-15')), true);
select set_config('t.c2', (select invite_code from public.create_deal('Loan 2', 'operator', 42000, 8, 24, '2026-06-01')), true);
select public.create_deal('Loan 3 claimed', 'operator', 30000, 10, 6, '2026-01-01');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select set_config('t.d1', public.accept_deal_invite(current_setting('t.c1'), 60000, 9.5, 12, '2024-01-15')::text, true);
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
select set_config('t.d2', public.accept_deal_invite(current_setting('t.c2'), 40000, 8, 24, '2026-06-01')::text, true);
select tests.confirm_funds(current_setting('t.d1')::uuid);
select tests.confirm_funds(current_setting('t.d2')::uuid);
-- Loan 1 repaid: both confirm "Capital and interest repaid" (pos 9), after a reported delay.
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select set_config('t.m9', (select id::text from public.deal_milestones where deal_id = current_setting('t.d1')::uuid and pos = 9), true);
select public.record_milestone_event(current_setting('t.m9')::uuid, 'delay', 'Paid three weeks late');
select public.record_milestone_event(current_setting('t.m9')::uuid, 'confirm');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select public.record_milestone_event(current_setting('t.m9')::uuid, 'confirm');

select tests.ok((select count(*) from public.my_track_record()) = 3, 'operator sees all three loans');
select tests.ok((select basis from public.my_track_record() where title = 'Loan 3 claimed') = 'self_reported', 'never accepted = self-reported');
select tests.ok((select basis from public.my_track_record() where deal_id = current_setting('t.d1')::uuid) = 'both', 'accepted = confirmed by both');
select tests.ok((select outcome from public.my_track_record() where deal_id = current_setting('t.d1')::uuid) = 'repaid_late', 'repaid after a delay on the repayment step = repaid late');
select tests.ok((select due_on from public.my_track_record() where deal_id = current_setting('t.d1')::uuid) = '2025-01-15', 'due date = start + term');
select tests.ok((select terms_match from public.my_track_record() where deal_id = current_setting('t.d2')::uuid) = false, 'different amounts flagged');
select tests.ok((select basis from public.my_track_record() where deal_id = current_setting('t.d2')::uuid) = 'self_reported', 'joined but terms differ = not confirmed by both');
select tests.ok((select terms_match from public.my_track_record() where title = 'Loan 3 claimed') is null, 'no lender terms for self-reported');
select tests.ok((select outcome from public.my_track_record() where title = 'Loan 3 claimed') = 'overdue', 'past due and not repaid = overdue');
select tests.ok((select count(distinct lender_ref) from public.my_track_record() where lender_ref is not null) = 2, 'two different lenders, numbered not named');

-- A lender has no track record of their own and cannot read anyone else's.
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select tests.ok((select count(*) from public.my_track_record()) = 0, 'a lender has no operator track record');
select tests.throws('select * from public.track_record_loans(''00000000-0000-0000-0000-0000000000c3'')', 'members cannot call the internal function', '42501');

-- Withdrawn invites drop off; accepted loans never can (deals_guard).
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select public.withdraw_deal_invite((select deal_id from public.my_track_record() where title = 'Loan 3 claimed'));
select tests.ok((select count(*) from public.my_track_record()) = 2, 'withdrawn self-reported loan leaves the record');
