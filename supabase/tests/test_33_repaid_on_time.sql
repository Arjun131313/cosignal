-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- "Repaid on time" needs both confirmations by the due date and matching terms; otherwise it is just "repaid".
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select set_config('t.c1', (select invite_code from public.create_deal('Early', 'operator', 50000, 9, 24, (current_date - 30)::date)), true);
select set_config('t.c2', (select invite_code from public.create_deal('Confirmed after due', 'operator', 50000, 9, 6, '2024-01-01')), true);
select set_config('t.c3', (select invite_code from public.create_deal('Terms differ', 'operator', 50000, 9, 24, (current_date - 30)::date)), true);
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select set_config('t.d1', public.accept_deal_invite(current_setting('t.c1'), 50000, 9, 24, (current_date - 30)::date)::text, true);
select set_config('t.d2', public.accept_deal_invite(current_setting('t.c2'), 50000, 9, 6, '2024-01-01')::text, true);
select set_config('t.d3', public.accept_deal_invite(current_setting('t.c3'), 45000, 9, 24, (current_date - 30)::date)::text, true);
select tests.confirm_funds(d::uuid) from unnest(array[current_setting('t.d1'), current_setting('t.d2'), current_setting('t.d3')]) d;
select public.record_milestone_event(m.id, 'confirm') from public.deal_milestones m
 where m.pos = 9 and m.deal_id in (current_setting('t.d1')::uuid, current_setting('t.d2')::uuid, current_setting('t.d3')::uuid);
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select public.record_milestone_event(m.id, 'confirm') from public.deal_milestones m
 where m.pos = 9 and m.deal_id in (current_setting('t.d1')::uuid, current_setting('t.d2')::uuid, current_setting('t.d3')::uuid);

select tests.ok((select outcome from public.my_repayments() where deal_id = current_setting('t.d1')::uuid) = 'repaid_on_time', 'confirmed by both before the due date = on time');
select tests.ok((select outcome from public.my_repayments() where deal_id = current_setting('t.d2')::uuid) = 'repaid', 'confirmed long after the due date = repaid, timing not confirmed');
select tests.ok((select outcome from public.my_repayments() where deal_id = current_setting('t.d3')::uuid) = 'repaid', 'terms differ = repaid, timing not confirmed');
select tests.ok((select outcome from public.my_track_record() where deal_id = current_setting('t.d2')::uuid) = 'repaid', 'track record uses the same rule');
select tests.ok((select outcome from public.my_track_record() where deal_id = current_setting('t.d1')::uuid) = 'repaid_on_time', 'track record on time');
select tests.throws('select public.repayment_outcome(null, current_date, true)', 'members cannot call the helper', '42501');
