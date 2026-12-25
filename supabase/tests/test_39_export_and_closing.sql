-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- A member's own copy of their data, and closing an account that has loan records.
insert into public.sandbox_members (user_id) values ('00000000-0000-0000-0000-0000000000a1'), ('00000000-0000-0000-0000-0000000000b2'), ('00000000-0000-0000-0000-0000000000c3');
insert into public.listings (id, operator_id, status, title, summary, town, purchase_price, finished_value, published_at) values
  ('00000000-0000-0000-0000-00000000aaaa', '00000000-0000-0000-0000-0000000000c3', 'published', 'Asked about (fictional)', 'Words by Olivia', 'Long Eaton', 100000, 200000, now()),
  ('00000000-0000-0000-0000-00000000bbbb', '00000000-0000-0000-0000-0000000000c3', 'draft', 'Nobody asked (fictional)', 'Words by Olivia', 'Long Eaton', 100000, 200000, null);
insert into public.listing_events (listing_id, kind) values ('00000000-0000-0000-0000-00000000bbbb', 'submitted');
create function pg_temp.act(who text, aal text default 'aal2') returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000' || who, true),
         set_config('request.jwt.claims', '{"aal":"' || aal || '"}', true) $$;
grant execute on function pg_temp.act(text, text) to public;
\set OLIVIA '00000000-0000-0000-0000-0000000000c3'

-- A loan with a delay and a message, one nobody joined, an introduction not yet accepted, a file, a share link.
select tests.approve('00000000-0000-0000-0000-0000000000a1', 'investor'), tests.approve('00000000-0000-0000-0000-0000000000b2', 'investor'), tests.approve('00000000-0000-0000-0000-0000000000c3', 'operator');
set local role authenticated;
select pg_temp.act('c3');
select set_config('t.c', (select invite_code from public.create_deal('Shared loan', 'operator', 50000, 9, 12, (current_date - 200)::date)), true);
select public.create_deal('Nobody joined', 'operator', 20000, 9, 12, current_date);
select public.create_track_record_share('For Alice (fictional)');
select public.add_listing_file('00000000-0000-0000-0000-00000000bbbb', 'Valuation', 'valuation.pdf', 1000);
select pg_temp.act('a1', 'aal1');
select set_config('t.d', public.accept_deal_invite(current_setting('t.c'), 50000, 9, 12, (current_date - 200)::date)::text, true);
insert into public.deal_messages (deal_id, sender_id, body) values (current_setting('t.d')::uuid, '00000000-0000-0000-0000-0000000000a1', 'When will the roof be done?');
select set_config('t.i', public.request_introduction('00000000-0000-0000-0000-00000000aaaa', 'Please may I read the valuation?')::text, true);
select pg_temp.act('c3');
select public.record_milestone_event((select id from public.deal_milestones where deal_id = current_setting('t.d')::uuid and pos = 5), 'delay', 'Two months late.');

-- The copy: my own data, both sides of a shared loan, and nothing the pages hide.
select pg_temp.act('c3', 'aal1');
select tests.throws('select public.export_my_data()', 'needs two-step sign-in', '42501');
select tests.throws('select * from public.closing_summary()', 'needs two-step sign-in', '42501');
select pg_temp.act('c3');
select set_config('t.x', public.export_my_data()::text, true);
select tests.ok(current_setting('t.x')::jsonb #>> '{account,email}' = 'olivia@example.test', 'my email');
select tests.ok(jsonb_array_length(current_setting('t.x')::jsonb -> 'loan_records') = 2, 'both loan records');
select tests.ok(current_setting('t.x') like '%When will the roof be done?%' and current_setting('t.x') like '%Two months late.%', 'messages and history');
select tests.ok(current_setting('t.x')::jsonb #>> '{companies,0,company_number}' = 'OP123456' and jsonb_array_length(current_setting('t.x')::jsonb -> 'listings') = 2, 'company and listings');
select tests.ok(current_setting('t.x')::jsonb #> '{introductions,0,other_side}' = 'null', 'an investor who has not been accepted stays unnamed');
select tests.ok(current_setting('t.x') not like '%00000000-0000-0000-0000-0000000000%', 'no member ids');
select tests.ok(current_setting('t.x') not like '%storage_path%' and current_setting('t.x') not like '%alice@%' and current_setting('t.x') not like '%token%', 'no storage paths, other emails or codes');
select pg_temp.act('b2', 'aal1');
select tests.ok(jsonb_array_length(public.export_my_data() -> 'loan_records') = 0, 'nobody else''s loans');
-- Introductions switched off for me: my own words stay in my copy, the other side's do not.
select pg_temp.act('a1', 'aal1');
select set_config('t.x', public.export_my_data()::text, true);
select tests.ok(current_setting('t.x')::jsonb #>> '{introductions,0,other_side}' = 'Olivia Operator', 'investor sees the operator while it is on');
select public.report_listing('00000000-0000-0000-0000-00000000aaaa', 'Wrong photo (fictional).');
reset role;
delete from public.sandbox_members where user_id = '00000000-0000-0000-0000-0000000000a1';
update public.content_reports set status = 'removed', quoted = 'WORDS STAFF REMOVED', decided_at = now();
set local role authenticated;
select set_config('t.x', public.export_my_data()::text, true);
select tests.ok(current_setting('t.x')::jsonb #> '{introductions,0,other_side}' = 'null' and current_setting('t.x')::jsonb #> '{introductions,0,development}' = 'null', 'switched off: no name or listing');
select tests.ok(current_setting('t.x')::jsonb #>> '{introductions,0,messages,0,message}' = 'Please may I read the valuation?', 'my own note stays');
select tests.ok(current_setting('t.x')::jsonb #>> '{reports_you_made,0,status}' = 'answered' and current_setting('t.x') not like '%WORDS STAFF REMOVED%', 'removed wording does not come back');
reset role;
insert into public.sandbox_members (user_id) values ('00000000-0000-0000-0000-0000000000a1');
select tests.ok((select count(*) from public.audit_log where action = 'data.exported') = 4, 'each copy is logged');
insert into public.audit_log (actor_id, action) select '00000000-0000-0000-0000-0000000000b2', 'data.exported' from generate_series(1, 19);
set local role authenticated;
select pg_temp.act('b2', 'aal1');
select tests.throws('select public.export_my_data()', 'hourly limit', '54000');

-- Closing: only server code does it, and not for staff.
select pg_temp.act('c3');
select tests.ok((select loan_records = 1 and open_loans = 1 and unaccepted_records = 1 and introductions = 1 and listings = 2 and files = 1 from public.closing_summary()), 'summary');
select tests.throws('select public.close_account(''00000000-0000-0000-0000-0000000000c3'')', 'members cannot call it', '42501');
select tests.throws('select public.erase_loan_record(''00000000-0000-0000-0000-0000000000c3'')', 'nor erase a loan', '42501');
select tests.throws('select public.run_retention()', 'nor delete old data', '42501');
select tests.throws('select * from public.closed_accounts', 'nor read who closed', '42501');
select pg_temp.act('d4');
select tests.throws('select * from public.closing_summary()', 'staff logins are closed by an administrator', '42501');
reset role; set local role service_role;
select tests.throws('select public.close_account(''00000000-0000-0000-0000-0000000000d4'')', 'staff refused', '42501');
select tests.throws('select public.erase_loan_record(''00000000-0000-0000-0000-0000000000c3'')', 'server key cannot erase one loan', '42501');
select public.close_account(:'OLIVIA');
select public.close_account(:'OLIVIA'); -- harmless twice
select tests.ok(public.clean_up_queue() -> 'logins' = jsonb_build_array(jsonb_build_object('user_id', :'OLIVIA', 'keep_profile', true)), 'login waits for server code; profile needed');
select tests.ok(jsonb_array_length(public.clean_up_queue() -> 'files') = 1, 'file waits for server code');
select public.files_deleted(array(select jsonb_array_elements_text(public.clean_up_queue() -> 'files')));
select tests.ok(jsonb_array_length(public.clean_up_queue() -> 'files') = 1, 'kept a day in case of a late upload');
select public.login_removed(:'OLIVIA');
select tests.ok(jsonb_array_length(public.clean_up_queue() -> 'logins') = 0, 'nothing more to do for now');

reset role;
select tests.ok((select full_name = 'Former member' and country is null and location is null and bio is null and not phone_verified from public.profiles where id = :'OLIVIA'), 'profile emptied');
select tests.ok(not exists (select 1 from public.companies where owner_id = :'OLIVIA') and not exists (select 1 from public.member_roles where user_id = :'OLIVIA')
  and not exists (select 1 from public.verification_checks where user_id = :'OLIVIA') and not exists (select 1 from public.track_record_shares)
  and not exists (select 1 from public.listing_files), 'own rows gone');
select tests.ok((select count(*) = 1 from public.deals) and (select count(*) = 1 from public.milestone_events where kind = 'delay'), 'shared loan and its delay kept; the unjoined one gone');
select tests.ok((select title = 'Asked about (fictional)' and summary = '' and status = 'closed' and operator_id is null from public.listings), 'only the listing someone asked about, without wording or owner');
select tests.ok((select status = 'ended' and operator_id is null from public.introductions), 'introduction ended');
select tests.ok((select count(*) = 2 from public.notifications where user_id = '00000000-0000-0000-0000-0000000000a1' and kind in ('account_closed', 'introduction_ended')), 'the other side was told');

-- A token that has not run out is worth nothing.
set local role authenticated;
select pg_temp.act('c3');
select tests.throws('select public.export_my_data()', 'closed account cannot export', '42501');
select tests.throws('select public.create_deal(''Back again'', ''operator'', 50000, 9, 12, current_date)', 'nor record');
select tests.ok((select count(*) from public.my_deals) = 0, 'nor read');
select tests.throws('insert into public.member_roles (user_id, role) values (''00000000-0000-0000-0000-0000000000c3'', ''investor'')', 'nor take a role', '42501');
select tests.ok(tests.affected('update public.profiles set full_name = ''Olivia again''') = 0, 'nor rename');

-- The other side keeps the record and sees who has gone.
select pg_temp.act('a1', 'aal1');
select tests.ok((select counterparty_name = 'Former member' from public.my_deals), 'former member');
select tests.ok(public.other_side_closed_at(current_setting('t.d')::uuid) is not null, 'and when');
select tests.ok((select count(*) from public.deal_messages) = 1, 'messages kept');
select pg_temp.act('b2', 'aal1');
select tests.ok(public.other_side_closed_at(current_setting('t.d')::uuid) is null, 'outsiders learn nothing');

-- The same company cannot start afresh on another account.
reset role; set local role service_role;
select tests.throws('insert into public.companies (owner_id, company_number, name, status, source) values (''00000000-0000-0000-0000-0000000000b2'', ''OP123456'', ''Olivia Homes Ltd'', ''active'', ''fixture'')', 'company with loan records needs a staff check', '42501');
delete from public.company_history where company_number = 'OP123456';

-- Both sides gone: still kept, nobody told twice, no false surname match.
select public.close_account('00000000-0000-0000-0000-0000000000a1');
reset role;
select tests.ok((select count(*) from public.deals) = 1, 'the record outlives both accounts');
select tests.ok((select count(*) from public.listings) = 0 and (select count(*) from public.introductions) = 0, 'the introduction does not');
select tests.ok(not exists (select 1 from public.deal_integrity_flags), 'two former members are not a match');
select tests.ok(not exists (select 1 from public.notifications where user_id = :'OLIVIA'), 'nothing sent to a closed account');

-- When the last loan record goes, so does the empty profile.
select tests.throws('delete from public.profiles where id = ''00000000-0000-0000-0000-0000000000c3''', 'profile held by the loan', '23503');
select public.erase_loan_record(id) from public.deals;
select tests.ok((select count(*) = 2 from jsonb_array_elements(public.clean_up_queue() -> 'logins') q where q ->> 'keep_profile' = 'false'), 'both logins ready to go completely');
delete from auth.users where id = :'OLIVIA';
select tests.ok(not exists (select 1 from public.profiles where id = :'OLIVIA') and not exists (select 1 from public.closed_accounts where user_id = :'OLIVIA'), 'nothing left');
