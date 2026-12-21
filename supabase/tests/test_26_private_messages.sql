-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- Messages: only the two parties can read and send; staff cannot read; no spoofing.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select set_config('t.code', (select invite_code from public.create_deal('Loan D', 'operator', 25000, 9.5, 12, '2027-03-03')), true);
select set_config('t.deal', (select id::text from public.deals limit 1), true);
select tests.throws(format('insert into public.deal_messages (deal_id, sender_id, body) values (%L, ''00000000-0000-0000-0000-0000000000c3'', ''early'')', current_setting('t.deal')), 'no messages before the other party joins', '42501');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select public.accept_deal_invite(current_setting('t.code'), 25000, 9.5, 12, '2027-03-03');
insert into public.deal_messages (deal_id, sender_id, body) values (current_setting('t.deal')::uuid, '00000000-0000-0000-0000-0000000000a1', 'Has the solicitor sent the draft?');
select tests.throws(format('insert into public.deal_messages (deal_id, sender_id, body) values (%L, ''00000000-0000-0000-0000-0000000000c3'', ''forged'')', current_setting('t.deal')), 'cannot send as the other party', '42501');
select tests.throws(format('insert into public.deal_messages (deal_id, sender_id, body) values (%L, ''00000000-0000-0000-0000-0000000000a1'', ''   '')', current_setting('t.deal')), 'blank message rejected', '23514');
select tests.throws(format('insert into public.deal_messages (deal_id, sender_id, body) values (%L, ''00000000-0000-0000-0000-0000000000a1'', %L)', current_setting('t.deal'), repeat('x', 2001)), 'over-long message rejected', '23514');
select tests.throws(format('insert into public.deal_messages (id, deal_id, sender_id, body) values (999, %L, ''00000000-0000-0000-0000-0000000000a1'', ''x'')', current_setting('t.deal')), 'cannot choose ids');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select tests.ok((select count(*) from public.deal_messages) = 1, 'operator reads the message');
insert into public.deal_messages (deal_id, sender_id, body) values (current_setting('t.deal')::uuid, '00000000-0000-0000-0000-0000000000c3', 'Yes, this morning.');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
select tests.ok((select count(*) from public.deal_messages) = 0, 'outsider reads nothing');
select tests.throws(format('insert into public.deal_messages (deal_id, sender_id, body) values (%L, ''00000000-0000-0000-0000-0000000000b2'', ''hi'')', current_setting('t.deal')), 'outsider cannot send', '42501');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d4';
set local request.jwt.claims = '{"aal":"aal1"}';
select tests.ok((select count(*) from public.deals) = 0, 'staff without two-step sign-in see no deals');
set local request.jwt.claims = '{"aal":"aal2"}';
select tests.ok((select count(*) from public.deal_messages) = 0, 'staff cannot read private messages');
select tests.ok((select count(*) from public.deals) = 1, 'staff can see the deal itself');
select tests.ok((select count(*) from public.milestone_events) = 0 and (select count(*) from public.deal_milestones) = 10, 'staff can see milestones');
