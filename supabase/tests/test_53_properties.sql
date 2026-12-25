-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- One update reaches every lender on a property; no lender learns of another; what was sent stays.
create function pg_temp.act(who text, aal text default 'aal2') returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000' || who, true),
         set_config('request.jwt.claims', '{"aal":"' || aal || '"}', true) $$;
grant execute on function pg_temp.act(text, text) to public;
insert into public.member_roles (user_id, role) values ('00000000-0000-0000-0000-0000000000b2', 'investor') on conflict do nothing;
set local role authenticated;
select pg_temp.act('c3');
select set_config('t.c1', (select invite_code from public.create_deal('Loan One', 'operator', 50000, 9, 12, (current_date - 200)::date)), true);
select set_config('t.c2', (select invite_code from public.create_deal('Loan Two', 'operator', 30000, 8, 12, (current_date - 100)::date)), true);
select pg_temp.act('a1');
select set_config('t.d1', public.accept_deal_invite(current_setting('t.c1'), 50000, 9, 12, (current_date - 200)::date)::text, true);
select tests.throws('select public.save_property(null, ''Mill Street'', ''Leeds'')', 'operators only', '42501');
select pg_temp.act('c3', 'aal1');
select tests.throws('select public.save_property(null, ''Mill Street'', ''Leeds'')', 'needs two-step sign-in', '42501');
select pg_temp.act('c3');
select set_config('t.p', public.save_property(null, 'Mill Street', 'Leeds')::text, true);
select public.set_loan_property(current_setting('t.d1')::uuid, current_setting('t.p')::uuid);
select public.set_loan_property((select id from public.deals where title = 'Loan Two'), current_setting('t.p')::uuid);
select set_config('t.d2', (select id::text from public.deals where title = 'Loan Two'), true);

-- Only loans the lender has joined receive an update.
select tests.throws(format('select public.post_property_update(%L, 20, 0, ''Strip-out finished on time.'', 90000, null)', current_setting('t.p')), 'budget and spending go together', '22023');
select public.post_property_update(current_setting('t.p')::uuid, 20, 0, 'Strip-out finished on time.', null, null);
select tests.ok((select count(*) from public.deal_updates) = 1, 'not sent to a loan nobody joined');
select pg_temp.act('b2');
select public.accept_deal_invite(current_setting('t.c2'), 30000, 8, 12, (current_date - 100)::date);
select pg_temp.act('c3');
select set_config('t.u', public.post_property_update(current_setting('t.p')::uuid, 40, 1, 'Roof on. The kitchen is a month late.', 90000, 61000)::text, true);
select tests.ok((select count(*) from public.deal_updates where percent_done = 40) = 2, 'one update, both loans');
select tests.throws(format('select public.post_property_update(%L, 30, 0, ''Going backwards is not allowed.'', null, null)', current_setting('t.p')), 'progress cannot go backwards', '22023');
select public.correct_property_update(current_setting('t.u')::uuid, 'The kitchen is two months late.');

-- Photos: checked by the server first, building only.
select set_config('t.ph', picture_id::text, true) from public.add_property_photo(current_setting('t.u')::uuid, 'New roof from the garden', 1000);
select tests.ok(public.open_property_photo(current_setting('t.ph')::uuid) is null, 'not shown until checked');
select tests.throws(format('select public.property_photo_checked(%L, 900)', current_setting('t.ph')), 'members cannot mark a photo as checked', '42501');
reset role;
select public.property_photo_checked(current_setting('t.ph')::uuid, 900);
set local role authenticated;

-- Each lender: their own loan, the figures and the photo. Nothing about the other.
select pg_temp.act('b2');
select tests.ok((select count(*) from public.deal_updates) = 2 and (select bool_and(deal_id::text = current_setting('t.d2')) from public.deal_updates), 'a lender reads the update and correction on their own loan only');
select tests.ok((select budget_pounds = 90000 and spent_pounds = 61000 and jsonb_array_length(photos) = 1 from public.deal_update_extras(current_setting('t.d2')::uuid)), 'with the figures and photo');
select tests.ok((select count(*) from public.deal_update_extras(current_setting('t.d1')::uuid)) = 0, 'not another loan''s');
select tests.ok((select count(*) from public.properties) + (select count(*) from public.property_loans) + (select count(*) from public.property_updates) + (select count(*) from public.property_update_loans) + (select count(*) from public.property_photos) = 0, 'the property itself is private');
select tests.ok(public.open_property_photo(current_setting('t.ph')::uuid) is not null, 'a lender can open the photo');
select tests.throws(format('select public.post_property_update(%L, 50, 0, ''A lender cannot write this one.'', null, null)', current_setting('t.p')), 'a lender cannot post', '42501');
select tests.throws(format('select public.remove_property_photo(%L)', current_setting('t.ph')), 'or remove a photo', '42501');
select tests.ok(public.export_my_data()::text like '%"spent_pounds": 61000%' and public.export_my_data()::text not like '%Mill Street%', 'the data copy has the figures, not the property');
select pg_temp.act('d4');
select tests.ok(public.open_property_photo(current_setting('t.ph')::uuid) is null and (select count(*) from public.reported_update_photos()) = 0, 'staff cannot open photos without a report');

-- Taking a loan off, or deleting the property, cannot undo what was sent.
select pg_temp.act('c3');
select public.set_loan_property(current_setting('t.d2')::uuid, null);
select tests.throws(format('select public.delete_property(%L)', current_setting('t.p')), 'a property with updates stays', '42501');
select set_config('t.p2', public.save_property(null, 'Typed by mistake', 'Leeds')::text, true);
select public.delete_property(current_setting('t.p2')::uuid);
select pg_temp.act('b2');
select tests.ok((select spent_pounds from public.deal_update_extras(current_setting('t.d2')::uuid)) = 61000, 'the lender keeps what they were sent');
reset role;
select tests.throws('update public.property_updates set spent_pounds = 1', 'figures never change', '42501');
select tests.throws('delete from public.property_updates', 'or go', '42501');
select tests.throws('delete from public.property_update_loans', 'nor who was sent them', '42501');

-- A report on one copy removes the words from every copy, and the photos. Delay and spending stay.
set local role authenticated;
select pg_temp.act('b2');
select public.report_update_or_review('update', (select deal_update_id from public.deal_update_extras(current_setting('t.d2')::uuid)), 'Shows a neighbour (fictional).');
select pg_temp.act('d4');
select tests.ok((select count(*) from public.reported_update_photos()) = 1 and public.open_property_photo(current_setting('t.ph')::uuid) is not null, 'staff see the photo while the report is open');
select public.decide_report((select id from public.content_reports), 'removed', 'Personal details (fictional).');
select pg_temp.act('c3');
select tests.ok((select count(*) from public.notifications where kind = 'wording_removed') = 2, 'one alert for each loan, so none points to the reporter');
select pg_temp.act('a1');
select tests.ok((select bool_and(body = '' and delay_months = 1) from public.deal_updates where percent_done = 40), 'gone from the other loan too');
select tests.ok((select photos -> 0 ->> 'removed_at' is not null and spent_pounds = 61000 from public.deal_update_extras(current_setting('t.d1')::uuid) where budget_pounds is not null), 'photo gone, figures stay');
select tests.ok(public.open_property_photo(current_setting('t.ph')::uuid) is null, 'and cannot be opened');
reset role;
select tests.ok(exists (select 1 from public.files_to_delete where store = 'project-photos'), 'the stored file is queued');

-- Loans confirmed as repaid are left out.
set local role authenticated;
select pg_temp.act('a1');
select tests.confirm_funds(current_setting('t.d1')::uuid);
select public.record_milestone_event((select id from public.deal_milestones where deal_id = current_setting('t.d1')::uuid and pos = 9), 'confirm');
select pg_temp.act('c3');
select public.record_milestone_event((select id from public.deal_milestones where deal_id = current_setting('t.d1')::uuid and pos = 9), 'confirm');
select tests.throws(format('select public.post_property_update(%L, 100, 1, ''Everything is finished now.'', null, null)', current_setting('t.p')), 'a repaid loan gets no more updates', '22023');

-- Closing: lenders keep what they were sent; the name goes. Erasing the loans clears the rest.
reset role;
select public.close_account('00000000-0000-0000-0000-0000000000c3');
select tests.ok((select name from public.properties) = 'Property' and (select count(*) from public.property_loans) = 0, 'the private name and the list of loans go');
select tests.ok((select count(*) from public.property_updates) = 2, 'what was sent stays');
select public.erase_loan_record(current_setting('t.d1')::uuid);
select public.erase_loan_record(current_setting('t.d2')::uuid);
select tests.ok((select count(*) from public.property_updates) + (select count(*) from public.property_photos) + (select count(*) from public.properties) = 0, 'nothing is left once the loans are erased');
