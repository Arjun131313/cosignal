-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- A milestone is complete only when BOTH parties confirm; disputes always show; delays stay in history.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select set_config('t.code', (select invite_code from public.create_deal('Loan A', 'operator', 25000, 9.5, 12, '2027-03-03')), true);
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select set_config('t.deal', public.accept_deal_invite(current_setting('t.code'), 25000, 9.5, 12, '2027-03-03')::text, true);
select set_config('t.m1', (select id::text from public.deal_milestones where deal_id = current_setting('t.deal')::uuid and pos = 1), true);
select set_config('t.m2', (select id::text from public.deal_milestones where deal_id = current_setting('t.deal')::uuid and pos = 2), true);
select set_config('t.m3', (select id::text from public.deal_milestones where deal_id = current_setting('t.deal')::uuid and pos = 3), true);
select set_config('t.m5', (select id::text from public.deal_milestones where deal_id = current_setting('t.deal')::uuid and pos = 5), true);

-- Milestone 1: pending -> one party -> both -> evidence.
select tests.ok((select status from public.deal_milestone_states(current_setting('t.deal')::uuid) where id = current_setting('t.m1')::uuid) = 'pending', 'starts pending');
select public.record_milestone_event(current_setting('t.m1')::uuid, 'confirm');
select tests.ok((select status from public.deal_milestone_states(current_setting('t.deal')::uuid) where id = current_setting('t.m1')::uuid) = 'one_party', 'one key is not enough');
select tests.throws(format('select public.record_milestone_event(%L, ''confirm'')', current_setting('t.m1')), 'cannot confirm twice', '22023');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select public.record_milestone_event(current_setting('t.m1')::uuid, 'confirm');
select tests.ok((select status from public.deal_milestone_states(current_setting('t.deal')::uuid) where id = current_setting('t.m1')::uuid) = 'both', 'both keys complete it');
select tests.throws(format('select public.record_milestone_event(%L, ''evidence'')', current_setting('t.m1')), 'evidence needs a description', '22023');
select public.record_milestone_event(current_setting('t.m1')::uuid, 'evidence', 'Introduction email, 1 March 2027');
select tests.ok((select status from public.deal_milestone_states(current_setting('t.deal')::uuid) where id = current_setting('t.m1')::uuid) = 'evidence', 'evidence noted');
select tests.throws(format('select public.record_milestone_event(%L, ''cancel'', ''changed mind'')', current_setting('t.m1')), 'cannot cancel a milestone both confirmed', '42501');
-- Disputing a completed milestone is allowed and shows.
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select public.record_milestone_event(current_setting('t.m1')::uuid, 'dispute', 'I did not receive the introduction pack');
select tests.ok((select status from public.deal_milestone_states(current_setting('t.deal')::uuid) where id = current_setting('t.m1')::uuid) = 'disputed', 'a later dispute shows as Disputed');
-- Withdrawing the dispute by confirming again restores it; both events remain.
select public.record_milestone_event(current_setting('t.m1')::uuid, 'confirm', 'Pack received after all');
select tests.ok((select status from public.deal_milestone_states(current_setting('t.deal')::uuid) where id = current_setting('t.m1')::uuid) = 'evidence', 're-confirmed');
select tests.ok((select count(*) from public.milestone_events where milestone_id = current_setting('t.m1')::uuid) = 5, 'full history kept');

-- Milestone 2: conflicting answers show as Disputed.
select public.record_milestone_event(current_setting('t.m2')::uuid, 'confirm');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select tests.throws(format('select public.record_milestone_event(%L, ''dispute'')', current_setting('t.m2')), 'dispute needs a reason', '22023');
select public.record_milestone_event(current_setting('t.m2')::uuid, 'dispute', 'Valuation report not yet received');
select tests.ok((select status from public.deal_milestone_states(current_setting('t.deal')::uuid) where id = current_setting('t.m2')::uuid) = 'disputed', 'conflict shows as Disputed');

-- Milestone 5: delay is shown until both confirm, and stays in history after.
select public.record_milestone_event(current_setting('t.m5')::uuid, 'delay', 'Solicitor needs two more weeks');
select tests.ok((select status from public.deal_milestone_states(current_setting('t.deal')::uuid) where id = current_setting('t.m5')::uuid) = 'delayed', 'delayed');
select public.record_milestone_event(current_setting('t.m5')::uuid, 'confirm');
select tests.ok((select status from public.deal_milestone_states(current_setting('t.deal')::uuid) where id = current_setting('t.m5')::uuid) = 'delayed', 'still delayed with one key');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select public.record_milestone_event(current_setting('t.m5')::uuid, 'confirm');
select tests.ok((select status from public.deal_milestone_states(current_setting('t.deal')::uuid) where id = current_setting('t.m5')::uuid) = 'both', 'complete once both confirm');
select tests.ok(exists (select 1 from public.milestone_events where milestone_id = current_setting('t.m5')::uuid and kind = 'delay'), 'delay remains in the history');

-- Milestone 3: cancelled only when both parties cancel.
select public.record_milestone_event(current_setting('t.m3')::uuid, 'cancel', 'Terms agreed in one step with legal docs');
select tests.ok((select status from public.deal_milestone_states(current_setting('t.deal')::uuid) where id = current_setting('t.m3')::uuid) = 'pending', 'one cancel does not cancel');
select tests.throws(format('select public.record_milestone_event(%L, ''cancel'', ''again'')', current_setting('t.m3')), 'cannot cancel twice', '22023');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select public.record_milestone_event(current_setting('t.m3')::uuid, 'cancel', 'Agreed');
select tests.ok((select status from public.deal_milestone_states(current_setting('t.deal')::uuid) where id = current_setting('t.m3')::uuid) = 'cancelled', 'both cancels cancel');
select tests.throws(format('select public.record_milestone_event(%L, ''confirm'')', current_setting('t.m3')), 'no events after cancellation', '42501');

-- The view helper agrees.
select tests.ok((select status from public.deal_milestone_states(current_setting('t.deal')::uuid) where pos = 2) = 'disputed', 'deal_milestone_states reports status');
select tests.ok((select operator_position from public.deal_milestone_states(current_setting('t.deal')::uuid) where pos = 2) = 'dispute', 'and each side''s position');
select tests.throws(format('select public.record_milestone_event(%L, ''approve'')', current_setting('t.m2')), 'unknown action rejected', '22023');
