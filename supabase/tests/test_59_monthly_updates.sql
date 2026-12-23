-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- Monthly updates: drafted from the record, the difficult parts cannot be left out, sent once, never changed.
create function pg_temp.act(who text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000' || who, true), set_config('request.jwt.claims', '{"aal":"aal2"}', true) $$;
grant execute on all functions in schema pg_temp to public;
set local role authenticated;
select pg_temp.act('c3');
select set_config('t.c1', (select invite_code from public.create_deal('Alpha', 'operator', 50000, 9, 12, (current_date - 500)::date)), true);
select set_config('t.c2', (select invite_code from public.create_deal('Beta', 'operator', 40000, 9, 12, (current_date - 100)::date)), true);
select pg_temp.act('a1');
select set_config('t.d1', public.accept_deal_invite(current_setting('t.c1'), 50000, 9, 12, (current_date - 500)::date)::text, true);
select set_config('t.d2', public.accept_deal_invite(current_setting('t.c2'), 40000, 9, 12, (current_date - 100)::date)::text, true);
select pg_temp.act('c3');
select tests.ok((select count(*) from public.my_monthly_drafts()) = 0, 'a loan joined this month has nothing for last month');

reset role;
select set_config('t.m', public.update_month()::text, true);
alter table public.deals disable trigger user;
update public.deals set accepted_at = now() - interval '3 months' where id in (current_setting('t.d1')::uuid, current_setting('t.d2')::uuid);
alter table public.deals enable trigger user;
insert into public.milestone_events (milestone_id, deal_id, actor_id, party, kind, note, created_at)
select m.id, m.deal_id, '00000000-0000-0000-0000-0000000000a1', 'investor', 'dispute', 'Private words', (current_setting('t.m')::date + 10)::timestamptz
  from public.deal_milestones m where m.deal_id = current_setting('t.d1')::uuid and m.pos = 6;
insert into public.milestone_events (milestone_id, deal_id, actor_id, party, kind, created_at)
select m.id, m.deal_id, '00000000-0000-0000-0000-0000000000c3', 'operator', 'confirm', (current_setting('t.m')::date - 5)::timestamptz
  from public.deal_milestones m where m.deal_id = current_setting('t.d2')::uuid and m.pos = 1;

-- One alert for the operator, however often the job runs.
set local role service_role;
select tests.ok(public.remind_monthly_updates() >= 1, 'the operator is told');
select tests.ok(public.remind_monthly_updates() = 0, 'once');

set local role authenticated;
select pg_temp.act('c3');
select tests.ok((select array_agg(title) from public.my_monthly_drafts()) = array['Alpha', 'Beta'], 'a draft for each loan');
select tests.ok((select facts -> 'disputed' ->> 0 is not null and jsonb_array_length(facts -> 'steps') = 1 and facts -> 'steps' -> 0 ->> 'entry' = 'dispute' from public.my_monthly_drafts() where title = 'Alpha'), 'with the dispute');
select tests.ok((select (facts ->> 'due_on')::date < current_date and not (facts ->> 'repaid')::boolean from public.my_monthly_drafts() where title = 'Alpha'), 'and the overdue date');
select tests.ok((select facts -> 'steps' = '[]' from public.my_monthly_drafts() where title = 'Beta'), 'only that month');
select tests.ok((select bool_and(facts::text !~* 'private words|50000|rate|a1') from public.my_monthly_drafts()), 'no notes, amounts, rates or people');
select set_config('t.items', jsonb_build_array(
  jsonb_build_object('deal_id', current_setting('t.d1'), 'percent', 60, 'delay', 2, 'body', 'Roof finished and windows ordered.'),
  jsonb_build_object('deal_id', current_setting('t.d2'), 'percent', 10, 'delay', 0, 'body', 'Too short'))::text, true);
select tests.throws('select public.send_monthly_updates(current_setting(''t.m'')::date, current_setting(''t.items'')::jsonb)', 'one mistake', '22023');
select tests.ok((select bool_and(sent_at is null) from public.my_monthly_drafts()), 'sends none of them');
select tests.throws('select public.send_monthly_updates((current_setting(''t.m'')::date - interval ''1 month'')::date, current_setting(''t.items'')::jsonb)', 'only the month just ended', '22023');
select set_config('t.items', jsonb_set(current_setting('t.items')::jsonb, '{1,body}', '"Surveyor visits next week, start on site after."')::text, true);
select public.post_deal_update(current_setting('t.d1')::uuid, 30, 3, 'Three months behind after the floods.');
select tests.ok((select (facts ->> 'worst_delay')::int = 3 from public.my_monthly_drafts() where title = 'Alpha'), 'an earlier delay is still said');
select set_config('t.items', jsonb_set(current_setting('t.items')::jsonb, '{1,body}', '"Roof finished and windows ordered."')::text, true);
select tests.ok(public.send_monthly_updates(current_setting('t.m')::date, current_setting('t.items')::jsonb) = 2, 'both sent');
select tests.throws('select public.send_monthly_updates(current_setting(''t.m'')::date, current_setting(''t.items'')::jsonb)', 'never twice', '22023');
select public.correct_deal_update((select deal_update_id from public.monthly_updates where deal_id = current_setting('t.d1')::uuid), 'The windows arrive in May, not April.');
select tests.ok((select corrections ->> 0 like 'The windows%' from public.my_monthly_drafts() where title = 'Alpha'), 'with any correction');
select tests.throws('select sending_id from public.monthly_updates', 'nobody is told which were sent together', '42501');
select tests.ok((select bool_and(sent_at is not null and sent_body is not null) from public.my_monthly_drafts()), 'shown as sent');

select pg_temp.act('a1');
select tests.ok((select count(*) from public.monthly_updates) = 2, 'the lender sees them');
select tests.ok((select facts -> 'steps' -> 0 ->> 'entry' = 'dispute' from public.monthly_updates where deal_id = current_setting('t.d1')::uuid), 'with what the record said');
select tests.ok((select count(*) from public.notifications where kind = 'deal_update') = 4, 'and is told each time');
select tests.throws('select public.send_monthly_updates(current_setting(''t.m'')::date, current_setting(''t.items'')::jsonb)', 'a lender cannot send one', '42501');
select tests.throws('delete from public.monthly_updates', 'nor delete one', '42501');
select tests.ok(jsonb_array_length(public.export_my_data() -> 'monthly_updates') = 2, 'in their copy of the data');
select pg_temp.act('b2');
select tests.ok((select count(*) from public.monthly_updates) = 0, 'nobody else sees them');
select tests.throws('select public.send_monthly_updates(current_setting(''t.m'')::date, current_setting(''t.items'')::jsonb)', 'or sends for them', '42501');

reset role;
select tests.throws('update public.monthly_updates set facts = ''{}''', 'never changed', '42501');
select tests.throws('delete from public.monthly_updates', 'never deleted alone', '42501');
update public.deal_updates set body = '', removed_at = now() where id = (select deal_update_id from public.monthly_updates where deal_id = current_setting('t.d1')::uuid);
select tests.ok(not exists (select 1 from public.deal_updates where body = 'Roof finished and windows ordered.'), 'removed wording goes from every copy');
select tests.ok(exists (select 1 from public.deal_updates where body like 'Three months behind%'), 'and nothing else');
delete from public.notifications where kind = 'monthly_drafts';
select tests.ok(public.remind_monthly_updates() = 0, 'nothing left to send, nobody told');
select public.erase_loan_record(current_setting('t.d1')::uuid);
select tests.ok((select count(*) from public.monthly_updates) = 1, 'goes with its loan');
set constraints all immediate;
