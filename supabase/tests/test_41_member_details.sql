-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- Business type, past projects and their photos, the investor questionnaire, and the contact form.
create function pg_temp.act(who text, aal text default 'aal2') returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000' || who, true),
         set_config('request.jwt.claims', '{"aal":"' || aal || '"}', true) $$;
grant execute on function pg_temp.act(text, text) to public;
\set OLIVIA '00000000-0000-0000-0000-0000000000c3'

-- ---- A sole trader: no company, but a way through -----------------------------------------
delete from public.companies where owner_id = :'OLIVIA';
insert into public.listings (id, operator_id, status, title, strategy, property_type, town, region, purchase_price, works_budget, finished_value) values
  ('00000000-0000-0000-0000-00000000aaaa', :'OLIVIA', 'draft', 'Six bed (fictional)', 'HMO', 'Terraced house', 'Long Eaton', 'East Midlands', 100000, 50000, 200000);
set local role authenticated;
select pg_temp.act('c3', 'aal1');
select tests.throws('select public.save_operator_business(''sole_trader'', ''Olivia Builds'', ''1 Made Up Street, Leeds'', 2015)', 'needs two-step', '42501');
select pg_temp.act('a1');
select tests.throws('select public.save_operator_business(''sole_trader'', ''Alice Builds'', ''1 Made Up Street, Leeds'', 2015)', 'operators only', '42501');
select pg_temp.act('c3');
select tests.throws('select public.change_listing(''00000000-0000-0000-0000-00000000aaaa'', ''submit'')', 'nothing known about the business', '22023');
select public.save_operator_business('limited_company', 'ignored', 'ignored', 2015);
select tests.throws('select public.change_listing(''00000000-0000-0000-0000-00000000aaaa'', ''submit'')', 'a company still has to be checked', '22023');
select tests.throws('select public.save_operator_business(''sole_trader'', '''', ''1 Made Up Street, Leeds'', 2015)', 'needs a trading name', '22023');
select tests.throws('select public.save_operator_business(''sole_trader'', ''Olivia Builds'', ''Leeds'', 2015)', 'needs an address', '22023');
select tests.throws('select public.save_operator_business(''sole_trader'', ''Olivia Builds'', ''1 Made Up Street, Leeds'', 2999)', 'not the future', '22023');
select public.save_operator_business('sole_trader', 'Olivia Builds', '1 Made Up Street, Leeds', 2015);
select public.change_listing('00000000-0000-0000-0000-00000000aaaa', 'submit');
select tests.throws('insert into public.operator_businesses (user_id, business_type) values (''00000000-0000-0000-0000-0000000000c3'', ''limited_company'')', 'only through the function', '42501');
reset role;
update public.platform_switches set enabled = true where key = 'listings';
select tests.approve('00000000-0000-0000-0000-0000000000a1', 'investor'), tests.approve('00000000-0000-0000-0000-0000000000c3', 'operator');
delete from public.investor_profiles;
insert into public.investor_profiles (user_id, experience, category, capital_band) values ('00000000-0000-0000-0000-0000000000a1', 'some', 'unsure', '10-50');
set local role authenticated;
select pg_temp.act('a1');
select tests.ok((select business_type = 'sole_trader' and trading_name = 'Olivia Builds' and trading_since = 2015 from public.operator_public_profiles where id = :'OLIVIA'), 'members see the type and trading name');
select tests.ok(tests.count_rows('select * from public.operator_businesses') = 0, 'but never the address');
select pg_temp.act('d4');
select tests.ok((select business_type = 'sole_trader' and business_address like '1 Made Up%' and company_name is null from public.listing_review_queue()), 'staff see what to compare');

-- ---- Past projects ------------------------------------------------------------------------
create function pg_temp.facts(more jsonb default '{}') returns jsonb language sql as $$
  select '{"title":"Mill flats (fictional)","strategy":"HMO","property_type":"Flats","town":"Leeds","region":"London","started_on":"2022-01-01","ended_on":"2023-02-01","purchase_price":100000,"works_cost":50000,"other_costs":5000,"ending":"sold","end_value":140000,"problems":["loss"],"story":"Dry rot doubled the works, and we sold for less than it cost."}'::jsonb || more $$;
grant execute on function pg_temp.facts(jsonb) to public;
select pg_temp.act('a1');
select tests.throws('select public.save_past_project(null, pg_temp.facts(), false)', 'operators only', '42501');
select pg_temp.act('c3', 'aal1');
select tests.throws('select public.save_past_project(null, pg_temp.facts(), false)', 'two-step', '42501');
select pg_temp.act('c3');
select tests.throws('select public.save_past_project(null, pg_temp.facts(''{"story":"A guaranteed 12% return for lenders, every time."}''), false)', 'no promises', '22023');
select tests.throws('select public.save_past_project(null, pg_temp.facts(''{"end_value":null}''), false)', 'sold needs a price', '22023');
select tests.throws('select public.save_past_project(null, pg_temp.facts(''{"ended_on":"2021-01-01"}''), false)', 'ends after it starts', '22023');
select tests.throws('select public.save_past_project(null, pg_temp.facts(''{"region":"Atlantis"}''), false)', 'known regions only', '22023');
select tests.throws('select public.save_past_project(null, pg_temp.facts(''{"problems":["fine"]}''), false)', 'known problems only', '22023');
select tests.throws('select public.save_past_project(null, pg_temp.facts(''{"story":""}''), true)', 'a problem needs an explanation', '22023');
select set_config('t.p', public.save_past_project(null, pg_temp.facts(), false)::text, true);
select set_config('t.draft', public.save_past_project(null, pg_temp.facts('{"title":"Never added (fictional)"}'), false)::text, true);
select tests.ok(tests.count_rows('select * from public.operator_past_projects(''00000000-0000-0000-0000-0000000000c3'')') = 0, 'a draft is not on the profile');
select pg_temp.act('d4');
select tests.ok(tests.count_rows('select * from public.past_projects') = 0, 'staff cannot read drafts');

-- Photos: through server code, checked before anyone sees them.
select pg_temp.act('a1');
select tests.throws(format('select public.add_project_picture(%L, ''The front'', 1000)', current_setting('t.p')), 'only my own', '42501');
select pg_temp.act('c3');
select tests.throws(format('select public.add_project_picture(%L, ''The front'', 9999999)', current_setting('t.p')), 'too big', '22023');
select set_config('t.pic', (select picture_id::text from public.add_project_picture(current_setting('t.p')::uuid, 'The front', 1000)), true);
select tests.ok(public.open_project_picture(current_setting('t.pic')::uuid) is null, 'not before it is checked');
select tests.throws(format('select public.project_picture_checked(%L, 1000)', current_setting('t.pic')), 'members cannot mark it checked', '42501');
reset role; set local role service_role;
select public.project_picture_checked(current_setting('t.pic')::uuid, 900);
reset role; set local role authenticated;
select tests.ok(public.open_project_picture(current_setting('t.pic')::uuid) = current_setting('t.p') || '/' || current_setting('t.pic') || '.jpg', 'then I can');

-- Added: permanent.
select public.save_past_project(current_setting('t.p')::uuid, pg_temp.facts(), true);
select tests.throws(format('select public.delete_project_draft(%L)', current_setting('t.p')), 'cannot be deleted', '42501');
select tests.throws('delete from public.past_projects', 'nor directly', '42501');
select tests.throws(format('select public.erase_past_project(%L)', current_setting('t.p')), 'nor by the inner function', '42501');
select tests.throws(format('select public.save_past_project(%L, pg_temp.facts(''{"problems":[]}''), true)', current_setting('t.p')), 'a problem stays', '22023');
select public.save_past_project(current_setting('t.p')::uuid, pg_temp.facts('{"works_cost":90000,"problems":["loss","late"]}'), false);
select tests.ok((select works_cost = 90000 and corrected_at is not null and jsonb_array_length(pictures) = 1 and cardinality(problems) = 2 from public.operator_past_projects(:'OLIVIA')), 'corrected, and says so');
select tests.ok((select as_was ->> 'works_cost' = '50000' and not as_was ? 'story' from public.past_project_events where kind = 'corrected'), 'the old figure is kept, not the wording');
reset role;
select tests.throws('delete from public.past_project_events', 'history closed to everyone', '42501');
set local role authenticated;

-- Investors see it only where listings are open to them. Off for real members.
reset role;
update public.platform_switches set enabled = false where key = 'listings';
set local role authenticated;
select pg_temp.act('a1');
select tests.ok(tests.count_rows('select * from public.operator_past_projects(''00000000-0000-0000-0000-0000000000c3'')') = 0, 'switched off');
select tests.ok(public.open_project_picture(current_setting('t.pic')::uuid) is null, 'photo too');
select tests.throws(format('select public.report_past_project(%L, ''Not theirs'')', current_setting('t.p')), 'nothing to report', 'P0002');
reset role;
insert into public.sandbox_members (user_id) values ('00000000-0000-0000-0000-0000000000a1'), (:'OLIVIA');
set local role authenticated;
select tests.ok(tests.count_rows('select * from public.operator_past_projects(''00000000-0000-0000-0000-0000000000c3'')') = 1, 'test logins together');
select tests.ok(public.open_project_picture(current_setting('t.pic')::uuid) is not null, 'photo too');
select tests.ok(tests.count_rows('select * from public.past_projects') = 0, 'never the table');
select pg_temp.act('b2');
select tests.ok(tests.count_rows('select * from public.operator_past_projects(''00000000-0000-0000-0000-0000000000c3'')') = 0, 'a real investor does not see a test login');

-- Reported: wording and photos go, facts and problems stay.
select pg_temp.act('a1');
select public.report_past_project(current_setting('t.p')::uuid, 'That is my house, not theirs.');
select pg_temp.act('d4');
select public.decide_report((select id from public.content_reports where target_type = 'past_project'), 'removed', 'Removed the wording (fictional).');
select pg_temp.act('a1');
select tests.ok((select title = 'Past project' and story = '' and wording_removed and pictures = '[]' and works_cost = 90000 and problems @> array['loss', 'late'] from public.operator_past_projects(:'OLIVIA')), 'facts stay');
reset role;
select tests.ok((select count(*) = 1 from public.files_to_delete where store = 'project-photos'), 'photo waits to be deleted');
select tests.ok(jsonb_array_length(public.clean_up_queue() -> 'photos') = 1 and jsonb_array_length(public.clean_up_queue() -> 'files') = 0, 'in its own queue');
set local role authenticated;

-- The words and photos cannot come back. The facts can still be put right.
select pg_temp.act('c3');
select public.save_past_project(current_setting('t.p')::uuid, pg_temp.facts('{"title":"Back again","story":"The same words, back again, word for word.","works_cost":91000,"problems":["loss","late"]}'), false);
select tests.ok((select title = 'Past project' and story = '' and wording_removed_at is not null and works_cost = 91000 from public.past_projects where id = current_setting('t.p')::uuid), 'only the facts change');
select tests.throws(format('select * from public.add_project_picture(%L, ''The front'', 1000)', current_setting('t.p')), 'no new photos', '42501');

-- ---- The investor questionnaire -----------------------------------------------------------
select pg_temp.act('c3');
select tests.throws('select public.save_investor_profile(''none'', ''unsure'', ''10-50'', true)', 'investors only', '42501');
select pg_temp.act('a1');
select tests.throws('select public.save_investor_profile(''none'', ''unsure'', ''10-50'', false)', 'risks first', '22023');
select tests.throws('select public.save_investor_profile(''none'', ''millionaire'', ''10-50'', true)', 'known answers only', '22023');
select public.save_investor_profile('none', 'unsure', '10-50', true);
select public.save_investor_profile('some', 'restricted', '50-100', true);
select tests.ok((select experience = 'some' and capital_band = '50-100' from public.investor_profiles), 'mine, and I can change it');
select pg_temp.act('c3');
select tests.ok(tests.count_rows('select * from public.investor_profiles') = 0, 'operators never');
select pg_temp.act('d4');
select tests.ok(tests.count_rows('select * from public.investor_profiles') = 0, 'nor staff');
select tests.ok(not exists (select 1 from public.audit_log where coalesce(reason, '') ~ '50-100|restricted'), 'nor through the log');

-- ---- Contact form -------------------------------------------------------------------------
reset role; set local role anon;
select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '{}', true);
select tests.ok(not public.contact_form_open(), 'closed to visitors');
select tests.throws('select public.send_contact_message(''v@example.test'', ''Something else'', ''Hello there, a question.'')', 'refused', '42501');
select tests.throws('select * from public.contact_messages', 'cannot read', '42501');
reset role; set local role authenticated;
select pg_temp.act('c3', 'aal1');
select public.send_contact_message('someone.else@example.test', 'Signing in or my account', 'I lost my phone and cannot sign in.');
select tests.throws('select public.send_contact_message(null, ''Prizes'', ''Hello there, a question.'')', 'known topics', '22023');
select tests.throws('select public.send_contact_message(null, ''Something else'', ''Hi'')', 'too short', '22023');
select tests.ok(tests.count_rows('select * from public.contact_messages') = 0, 'members cannot read the inbox');
select public.send_contact_message(null, 'Something else', 'Another message, number ' || g) from generate_series(1, 4) g;
select tests.throws('select public.send_contact_message(null, ''Something else'', ''One message too many.'')', 'hourly limit', '54000');
select tests.throws('select public.answer_contact_message(gen_random_uuid(), ''Answered it.'')', 'staff only', '42501');
select pg_temp.act('d4');
select tests.ok((select bool_and(email = 'olivia@example.test') and count(*) = 5 from public.contact_messages), 'staff read it, with the login''s own address');
select public.answer_contact_message((select id from public.contact_messages where topic like 'Signing%'), 'Reset after a call (fictional).');
select tests.throws(format('select public.answer_contact_message(%L, ''Again and again.'')', (select id from public.contact_messages where status = 'answered')), 'once', 'P0002');
reset role;
update public.platform_switches set enabled = true where key = 'public_contact';
set local role anon;
select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '{}', true);
select public.send_contact_message(' V@Example.test ', 'Something else', 'Hello there, a question.');
select tests.throws('select public.send_contact_message(''nonsense'', ''Something else'', ''Hello there, a question.'')', 'needs an address', '22023');
reset role;
select tests.ok(exists (select 1 from public.contact_messages where email = 'v@example.test' and member_id is null), 'saved once open');
set local role anon;
select public.send_contact_message('alice@example.test', 'Something else', 'Pretending to be a member, number ' || g) from generate_series(1, 5) g;
select tests.throws('select public.send_contact_message(''alice@example.test'', ''Something else'', ''One too many of these.'')', 'visitor limit', '54000');
reset role;

-- ---- The copy, closing, and keeping ---------------------------------------------------------
set local role authenticated;
select pg_temp.act('c3');
select set_config('t.x', public.export_my_data()::text, true);
select tests.ok(current_setting('t.x')::jsonb #>> '{business,address}' like '1 Made Up%' and jsonb_array_length(current_setting('t.x')::jsonb -> 'past_projects') = 2
  and jsonb_array_length(current_setting('t.x')::jsonb -> 'messages_to_us') = 5, 'operator copy');
select tests.ok(current_setting('t.x') not like '%Reset after a call%' and current_setting('t.x') not like '%storage_path%', 'not staff notes or paths');
select pg_temp.act('a1');
select tests.ok(public.export_my_data() #>> '{investor_questionnaire,category}' = 'restricted', 'investor copy');
reset role;
update public.contact_messages set answered_at = now() - interval '2 years' where status = 'answered';
select tests.ok(public.run_retention() = '{}', 'off to begin with');
update public.retention_periods set enabled = true where kind = 'contact_messages';
select tests.ok(public.run_retention() = '{"contact_messages": 1}', 'only answered messages');
select public.close_account(:'OLIVIA');
select public.close_account('00000000-0000-0000-0000-0000000000a1');
select tests.ok(not exists (select 1 from public.operator_businesses) and not exists (select 1 from public.past_projects) and not exists (select 1 from public.past_project_events)
  and not exists (select 1 from public.investor_profiles) and (select count(*) = 1 from public.contact_messages), 'all gone, with messages from the same address, except the other visitor''s');
