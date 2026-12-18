-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- Negative history is permanent: events, messages, terms and milestones are append-only for everyone,
-- and an accepted deal cannot be deleted or changed, even by the database owner.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select set_config('t.code', (select invite_code from public.create_deal('Loan C', 'operator', 25000, 9.5, 12, '2027-03-03')), true);
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select set_config('t.deal', public.accept_deal_invite(current_setting('t.code'), 25000, 9.5, 12, '2027-03-03')::text, true);
select public.record_milestone_event((select id from public.deal_milestones where pos = 5), 'delay', 'Funds late');
insert into public.deal_messages (deal_id, sender_id, body) values (current_setting('t.deal')::uuid, '00000000-0000-0000-0000-0000000000a1', 'Hello');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select tests.throws('update public.milestone_events set note = ''on time''', 'operator cannot edit a delay', '42501');
select tests.throws('delete from public.milestone_events', 'operator cannot delete a delay', '42501');
select tests.throws('delete from public.deal_messages', 'member cannot delete messages', '42501');
select tests.throws('update public.deal_messages set body = ''edited''', 'member cannot edit messages', '42501');
select tests.throws('delete from public.deal_terms', 'member cannot delete terms', '42501');
select tests.throws('delete from public.deal_milestones', 'member cannot delete milestones', '42501');
reset role;
set local role service_role;
select tests.throws('update public.milestone_events set note = ''x''', 'server cannot edit events', '42501');
select tests.throws('delete from public.milestone_events', 'server cannot delete events', '42501');
select tests.throws('delete from public.deal_messages', 'server cannot delete messages', '42501');
select tests.throws('insert into public.milestone_events (milestone_id, deal_id, actor_id, party, kind) select id, deal_id, ''00000000-0000-0000-0000-0000000000c3'', ''operator'', ''confirm'' from public.deal_milestones limit 1', 'server cannot insert events directly', '42501');
select tests.throws('delete from public.deals', 'server cannot delete deals', '42501');
reset role;
-- Database owner (what a misconfigured app connecting as postgres would use).
select tests.throws('update public.milestone_events set note = ''x''', 'owner cannot edit events', '42501');
select tests.throws('delete from public.milestone_events', 'owner cannot delete events', '42501');
select tests.throws('truncate public.milestone_events', 'owner cannot truncate events', '42501');
select tests.throws('truncate public.deal_messages', 'owner cannot truncate messages', '42501');
select tests.throws('update public.deal_terms set amount_pounds = 1', 'owner cannot rewrite terms', '42501');
select tests.throws('truncate public.deals cascade', 'owner cannot truncate deals', '42501');
select tests.throws(format('delete from public.deals where id = %L', current_setting('t.deal')), 'owner cannot delete an accepted deal', '42501');
select tests.throws(format('update public.deals set status = ''withdrawn'' where id = %L', current_setting('t.deal')), 'owner cannot move an accepted deal backwards', '42501');
select tests.throws(format('update public.deals set investor_id = ''00000000-0000-0000-0000-0000000000b2'' where id = %L', current_setting('t.deal')), 'owner cannot swap the investor', '42501');
select tests.ok((select count(*) from public.milestone_events where kind = 'delay') = 1, 'delay still there');
