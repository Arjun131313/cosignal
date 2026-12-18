-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- Members always act as their own side; outsiders cannot act or read.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select set_config('t.code', (select invite_code from public.create_deal('Loan B', 'operator', 25000, 9.5, 12, '2027-03-03')), true);
select set_config('t.m1', (select id::text from public.deal_milestones where pos = 1), true);
-- Before acceptance, nothing can be confirmed.
select tests.throws(format('select public.record_milestone_event(%L, ''confirm'')', current_setting('t.m1')), 'no events before the other party joins', '42501');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select set_config('t.deal', public.accept_deal_invite(current_setting('t.code'), 25000, 9.5, 12, '2027-03-03')::text, true);
select public.record_milestone_event(current_setting('t.m1')::uuid, 'confirm');
select tests.ok((select party from public.milestone_events where milestone_id = current_setting('t.m1')::uuid) = 'investor', 'side comes from who is signed in');
select tests.throws(format('insert into public.milestone_events (milestone_id, deal_id, actor_id, party, kind) values (%L, %L, ''00000000-0000-0000-0000-0000000000c3'', ''operator'', ''confirm'')', current_setting('t.m1'), current_setting('t.deal')), 'cannot insert events directly (e.g. as the other side)', '42501');
-- Bob is not a party.
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
select tests.throws(format('select public.record_milestone_event(%L, ''confirm'')', current_setting('t.m1')), 'outsider cannot confirm', '42501');
select tests.throws(format('select public.record_deal_terms(%L, 1, 1, 1, ''2027-01-01'')', current_setting('t.deal')), 'outsider cannot record terms', '42501');
select tests.ok((select count(*) from public.milestone_events) = 0, 'outsider sees no events');
select tests.ok((select count(*) from public.deal_terms) = 0, 'outsider sees no terms');
select tests.ok((select count(*) from public.deal_milestones) = 0, 'outsider sees no milestones');
select tests.ok((select count(*) from public.deal_milestone_states(current_setting('t.deal')::uuid)) = 0, 'outsider gets no milestone states');
-- Signed-out visitors get nothing.
reset role;
set local role anon;
set local request.jwt.claim.sub = '';
select tests.throws('select * from public.deals', 'anon cannot read deals', '42501');
select tests.throws('select * from public.deal_messages', 'anon cannot read messages', '42501');
select tests.throws('select * from public.my_deals', 'anon cannot read my_deals', '42501');
select tests.throws('select public.create_deal(''Loan'', ''operator'', 1, 1, 1, ''2027-01-01'')', 'anon cannot create deals', '42501');
-- Status helpers cannot be called directly by members (they do not check who is asking).
reset role;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
select tests.throws(format('select public.milestone_status(%L)', current_setting('t.m1')), 'members cannot call milestone_status directly', '42501');
select tests.throws(format('select public.milestone_party_position(%L, ''investor'')', current_setting('t.m1')), 'members cannot call milestone_party_position directly', '42501');
