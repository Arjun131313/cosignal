-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- The other side is alerted, never yourself; one message can be reported and removed by staff, and nothing else about it changes.
create function pg_temp.act(who text, aal text default 'aal2') returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000' || who, true),
         set_config('request.jwt.claims', '{"aal":"' || aal || '"}', true) $$;
grant execute on function pg_temp.act(text, text) to public;
create function pg_temp.kinds() returns text language sql security definer as $$ select coalesce(string_agg(kind, ',' order by id), '') from public.notifications where user_id = auth.uid() $$;
grant execute on function pg_temp.kinds() to public;
delete from public.notifications;
set local role authenticated;
select pg_temp.act('c3');
select set_config('t.c', (select invite_code from public.create_deal('Loan A', 'operator', 50000, 9, 12, (current_date - 200)::date)), true);
select tests.ok(pg_temp.kinds() = '', 'starting a record alerts nobody');
select pg_temp.act('a1', 'aal1');
select set_config('t.d', public.accept_deal_invite(current_setting('t.c'), 50000, 9, 12, (current_date - 200)::date)::text, true);
select tests.ok(pg_temp.kinds() = '', 'joining does not alert yourself');
select pg_temp.act('c3');
select tests.ok(pg_temp.kinds() = 'loan_joined', 'the creator hears once, without a second alert for the terms');

-- Steps and terms
select set_config('t.m', (select id::text from public.deal_milestones where deal_id = current_setting('t.d')::uuid and pos = 1), true);
select public.record_milestone_event(current_setting('t.m')::uuid, 'confirm');
select public.record_milestone_event(current_setting('t.m')::uuid, 'delay', 'A week late (fictional).');
select public.record_deal_terms(current_setting('t.d')::uuid, 60000, 9, 12, (current_date - 200)::date);
select tests.ok(pg_temp.kinds() = 'loan_joined', 'your own actions do not alert you');
select pg_temp.act('a1', 'aal1');
select tests.ok(pg_temp.kinds() = 'loan_step_confirm,loan_step_delay,loan_terms_changed', 'the other side hears each one');
select public.record_milestone_event(current_setting('t.m')::uuid, 'dispute', 'Not received (fictional).');

-- Messages: one unread alert however many arrive
insert into public.deal_messages (deal_id, sender_id, body) values (current_setting('t.d')::uuid, auth.uid(), 'First words');
insert into public.deal_messages (deal_id, sender_id, body) values (current_setting('t.d')::uuid, auth.uid(), 'Second words');
select pg_temp.act('c3');
select tests.ok(pg_temp.kinds() = 'loan_joined,loan_step_dispute,loan_message', 'dispute, then one message alert');
select public.mark_notifications_read();
select pg_temp.act('a1', 'aal1');
insert into public.deal_messages (deal_id, sender_id, body) values (current_setting('t.d')::uuid, auth.uid(), 'Third words');
select pg_temp.act('c3');
select tests.ok((select count(*) from public.notifications where kind = 'loan_message') = 2, 'a new alert once the last was read');
select tests.throws('select public.loan_alerts()', 'internal function closed');

-- Reporting
select set_config('t.x', (select id::text from public.deal_messages where body = 'Second words'), true);
select pg_temp.act('a1', 'aal1');
select tests.throws(format('select public.report_loan_message(%s, ''my own message'')', current_setting('t.x')), 'cannot report your own', 'P0002');
select pg_temp.act('b2');
select tests.throws(format('select public.report_loan_message(%s, ''nosy report'')', current_setting('t.x')), 'outsiders cannot report', 'P0002');
select pg_temp.act('c3', 'aal1');
select tests.throws(format('select public.report_loan_message(%s, ''one step only'')', current_setting('t.x')), 'needs two-step sign-in', '42501');
select pg_temp.act('c3');
select tests.throws(format('select public.report_loan_message(%s, ''bad'')', current_setting('t.x')), 'reason too short', '22023');
select public.report_loan_message(current_setting('t.x')::bigint, 'Abusive (fictional).');
select public.report_loan_message(current_setting('t.x')::bigint, 'Abusive again (fictional).');
select tests.throws('update public.deal_messages set body = ''Our staff removed this message after a report.''', 'members cannot remove one', '42501');
select pg_temp.act('d4');
select tests.ok((select count(*) = 1 and min(quoted) = 'Second words' from public.content_reports), 'staff see the one message reported, once');
select tests.ok((select count(*) from public.deal_messages) = 0, 'and no other message');
select public.decide_report((select id from public.content_reports), 'removed', 'Abusive (fictional).');
reset role;
select tests.ok((select string_agg(body, '|' order by id) from public.deal_messages where deal_id = current_setting('t.d')::uuid) = 'First words|Our staff removed this message after a report.|Third words', 'only that message changed');
select tests.throws('update public.deal_messages set body = ''Our staff removed this message after a report.''', 'not even the table owner can do it outside a report', '42501');
select tests.throws('delete from public.deal_messages', 'or delete', '42501');
set local role authenticated;
select pg_temp.act('a1', 'aal1');
select tests.ok((select count(*) from public.notifications where kind = 'loan_message_removed') = 1, 'its author is told');
