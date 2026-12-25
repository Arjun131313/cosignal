-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- Nobody discovers a real operator before staff have checked and approved them, whatever they call.
create function pg_temp.act(who text, aal text default 'aal2') returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000' || who, true),
         set_config('request.jwt.claims', '{"aal":"' || aal || '"}', true) $$;
grant execute on function pg_temp.act(text, text) to public;
\set ALICE '00000000-0000-0000-0000-0000000000a1'
\set OLIVIA '00000000-0000-0000-0000-0000000000c3'
-- What someone can discover about Olivia, by every route there is. Zero means nothing at all.
create function pg_temp.seen() returns bigint language sql as $$
  select (select count(*) from public.operator_public_profiles where id = '00000000-0000-0000-0000-0000000000c3')
       + (select count(*) from public.operator_company_facts('00000000-0000-0000-0000-0000000000c3'))
       + (select count(*) from public.operator_past_projects('00000000-0000-0000-0000-0000000000c3'))
       + (select count(*) from public.operator_reviews('00000000-0000-0000-0000-0000000000c3'))
       + (select count(*) from public.live_listings())
       + (select count(*) from public.listings) + (select count(*) from public.listing_files) + (select count(*) from public.companies)
       + (select count(*) from public.past_projects) + (select count(*) from public.operator_businesses) $$;
grant execute on function pg_temp.seen() to public;

-- Everything switched on, as if live, with a real listing, a past project and a shared record.
update public.platform_switches set enabled = true where key in ('listings', 'introductions', 'verification');
update auth.users set email_confirmed_at = null where id = :'ALICE';
insert into public.listings (id, operator_id, status, title, summary, town, purchase_price, finished_value, published_at)
values ('00000000-0000-0000-0000-00000000aaaa', :'OLIVIA', 'published', 'Six bed (fictional)', 'Words', 'Long Eaton', 100000, 200000, now());
insert into public.past_projects (operator_id, status, title, strategy, property_type, town, region, started_on, ended_on, purchase_price, works_cost, other_costs, ending, end_value, added_at)
values (:'OLIVIA', 'added', 'Old mill (fictional)', 'HMO', 'Flats', 'Leeds', 'London', '2022-01-01', '2023-01-01', 100000, 50000, 0, 'sold', 200000, now());
insert into public.investor_preferences (user_id, findable) values (:'ALICE', true);
set local role authenticated;
select pg_temp.act('c3');
select set_config('t.tok', (select token from public.create_track_record_share('For a lender')), true);

-- An operator approved, the investor not.
reset role;
select tests.approve(:'OLIVIA', 'operator');
set local role authenticated;
select pg_temp.act('c3');
select tests.ok(tests.count_rows('select * from public.findable_investors()') = 0, 'an operator is not shown an unchecked investor');
select pg_temp.act('a1', 'aal1');
select tests.ok((select status = 'email_needed' and not approved from public.my_applications()), 'starts with the email address');
reset role;
update auth.users set email_confirmed_at = now() where id = :'ALICE';
set local role authenticated;
select tests.ok(pg_temp.seen() = 0, 'an unchecked investor sees nothing, by any route');
select tests.throws('select public.request_introduction(''00000000-0000-0000-0000-00000000aaaa'', ''Please may I hear more?'')', 'and cannot ask for an introduction', 'P0002');
select tests.throws(format('select * from public.track_record_for_share(%L)', current_setting('t.tok')), 'nor open a shared track record', 'P0002');
select tests.ok(tests.count_rows(format('select * from public.past_loans_for_share(%L)', current_setting('t.tok'))) = 0, 'nor the past loans behind it');
select tests.throws('select public.member_approved(auth.uid(), ''investor'')', 'cannot probe who is approved', '42501');
select tests.throws('select * from public.member_applications', 'cannot read the table', '42501');
select tests.throws('insert into public.member_applications (user_id, role, state) values (auth.uid(), ''investor'', ''approved'')', 'cannot approve themselves', '42501');
select tests.throws('insert into public.application_checks (application_id, kind, outcome, method, scope) values (gen_random_uuid(), ''identity'', ''passed'', ''test'', ''I checked myself'')', 'cannot record a check', '42501');
select tests.throws('update public.check_rules set automatic = true', 'cannot change the rules', '42501');

-- Taking the operator role as well opens nothing.
select pg_temp.act('b2');
insert into public.member_roles (user_id, role) values ('00000000-0000-0000-0000-0000000000b2', 'operator');
select tests.ok(pg_temp.seen() = 0 and tests.count_rows('select * from public.findable_investors()') = 0, 'a second role is not a way in');

-- Applying. Off until the privacy notice is published, except for test logins.
reset role;
update public.platform_switches set enabled = false where key = 'verification';
set local role authenticated;
select pg_temp.act('a1', 'aal1');
select tests.throws('select public.save_member_details(''Alice Investor'', ''+447700900123'', ''United Kingdom'', ''1 Made Up Street, Leeds'')', 'no personal details taken while switched off', '42501');
select tests.throws('select public.submit_application(''investor'')', 'and no applications', '42501');
reset role;
update public.platform_switches set enabled = true where key = 'verification';
set local role authenticated;
select tests.ok((select status = 'onboarding_incomplete' and gaps = '{details,questions}' from public.my_applications()), 'says what is missing');
select tests.throws('select public.submit_application(''investor'')', 'not before the details are in', '22023');
select tests.throws('select public.submit_application(''operator'')', 'not for a role they do not have', '42501');
select tests.throws('select public.save_member_details(''Alice Investor'', ''07700 900123'', ''United Kingdom'', ''1 Made Up Street, Leeds'')', 'phone needs a country code', '22023');
select tests.throws('select public.save_member_details(''Alice Investor'', ''+447700900123'', ''United Kingdom'', ''1 Made Up Street, Leeds'', ''company'')', 'a company needs its number', '22023');
select public.save_member_details('Alice Investor', '+44 7700 900123', 'United Kingdom', '1 Made Up Street, Leeds');
select tests.ok((select phone = '+447700900123' from public.member_details), 'sees their own');
reset role;
insert into public.investor_profiles (user_id, experience, category, capital_band) values (:'ALICE', 'some', 'unsure', '10-50');
set local role authenticated;
select tests.ok((select status = 'not_started' from public.my_applications()), 'ready to send');
select set_config('t.a', public.submit_application('investor')::text, true);
select tests.ok((select status = 'submitted' and ref like 'APP-%' from public.my_applications()), 'sent, with a reference');
select tests.throws('select public.submit_application(''investor'')', 'once', '22023');
select tests.throws('select public.application_queue()', 'members cannot see the queue', '42501');
select tests.throws(format('select public.application_case(%L)', current_setting('t.a')), 'or a case', '42501');
select tests.throws(format('select public.decide_application(%L, ''approve'', ''Approving myself here'')', current_setting('t.a')), 'or decide one', '42501');
select tests.throws(format('select public.record_application_check(%L, ''identity'', ''passed'', ''video_call'', ''I checked myself'')', current_setting('t.a')), 'or record a check on themselves', '42501');
select tests.ok(tests.count_rows('select * from public.member_details') = 1, 'own details only');
select pg_temp.act('c3');
select tests.ok(tests.count_rows('select * from public.member_details') = 0, 'an operator cannot read an investor''s details');

-- Support staff answer questions and nothing else.
reset role;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000000099', 'sue@example.test');
insert into public.staff_roles (user_id, role) values ('00000000-0000-0000-0000-000000000099', 'support');
set local role authenticated;
select pg_temp.act('99');
select tests.ok(tests.count_rows('select * from public.help_queue()') = 0, 'support opens the questions');
select tests.throws('select public.application_queue()', 'support cannot see applications', '42501');
select tests.throws(format('select public.application_case(%L)', current_setting('t.a')), 'or open one', '42501');
select tests.ok(tests.count_rows('select * from public.profiles') = 1 and tests.count_rows('select * from public.member_roles') = 0 and pg_temp.seen() = 0, 'or read members');

-- Staff: every check, then two people.
select pg_temp.act('e5', 'aal1');
select tests.throws('select public.application_queue()', 'staff need two-step sign-in', '42501');
select pg_temp.act('e5');
select tests.ok((select status = 'submitted' and checks_passed = 2 and checks_needed = 7 from public.application_queue() where ref = (select q.ref from public.application_queue() q where q.role = 'investor')), 'in the queue');
select tests.ok(tests.count_rows('select * from public.member_details') = 0, 'staff cannot browse details');
select tests.ok(public.application_case(current_setting('t.a')::uuid) -> 'details' ->> 'phone' = '+447700900123', 'only by opening the case');
select tests.ok(exists (select 1 from public.audit_log where action = 'application.opened' and actor_id = '00000000-0000-0000-0000-0000000000e5'), 'which is logged');
select public.decide_application(current_setting('t.a')::uuid, 'take');
select tests.throws(format('select public.decide_application(%L, ''recommend'', ''Looks fine to me.'')', current_setting('t.a')), 'not before every check', '22023');
select tests.throws(format('select public.record_application_check(%L, ''proof_of_funds'', ''passed'', ''phone_call'', ''They said they have it.'')', current_setting('t.a')), 'a person''s word is not proof of funds', '22023');
select tests.throws(format('select public.record_application_check(%L, ''identity'', ''passed'', ''test'', ''Skipping the check'')', current_setting('t.a')), 'test checks only for test logins', '42501');
select tests.throws(format('select public.record_application_check(%L, ''identity'', ''passed'', ''provider'', ''A provider said yes'')', current_setting('t.a')), 'staff cannot speak for a provider', '22023');
select tests.throws(format('select public.record_application_check(%L, ''email'', ''passed'', ''phone_call'', ''They told me it'')', current_setting('t.a')), 'automatic checks are not typed in', '22023');
select tests.throws(format('select public.record_provider_check(%L, ''identity'', ''passed'', ''x'', ''y'', ''made up answer'')', current_setting('t.a')), 'only server code records a provider''s answer', '42501');
select public.decide_application(current_setting('t.a')::uuid, 'ask', 'Please book a video call for the identity check.');
select pg_temp.act('a1', 'aal1');
select tests.ok((select status = 'evidence_requested' and history @> '[{"kind":"asked"}]' from public.my_applications()), 'the member is told what is needed');
select tests.ok(exists (select 1 from public.notifications where kind = 'application_information'), 'and notified');
select public.answer_application('investor', 'reply', 'Tuesday at 10am would suit me.');
select pg_temp.act('e5');
select public.record_application_check(current_setting('t.a')::uuid, k, 'passed', 'video_call', 'Shown on a video call. Nothing kept.') from unnest('{phone,identity,residency,proof_of_funds,eligibility}'::text[]) k;
select public.decide_application(current_setting('t.a')::uuid, 'note', 'Private note for staff.');
select tests.throws(format('select public.decide_application(%L, ''approve'', ''All checks passed.'')', current_setting('t.a')), 'nobody has recommended it', '22023');
select public.decide_application(current_setting('t.a')::uuid, 'recommend', 'All checks passed.');
select tests.throws(format('select public.decide_application(%L, ''approve'', ''All checks passed.'')', current_setting('t.a')), 'not by the same person', '42501');
select pg_temp.act('a1', 'aal1');
select tests.ok((select status = 'under_review' and not history @> '[{"kind":"staff_note"}]' and not history @> '[{"kind":"recommended"}]' from public.my_applications()), 'staff notes stay with staff');
select tests.ok(pg_temp.seen() = 0, 'still nothing until approved');
select pg_temp.act('d4');
select public.decide_application(current_setting('t.a')::uuid, 'approve', 'All checks passed.');

-- Approved: the marketplace opens, and only as far as the switches say.
select pg_temp.act('a1', 'aal1');
select tests.ok((select status = 'approved' and approved and ends_at is not null from public.my_applications()), 'approved, with an end date');
select tests.ok((select count(*) from public.live_listings()) = 1 and (select count(*) from public.operator_public_profiles) = 1 and (select count(*) from public.operator_past_projects(:'OLIVIA')) = 1, 'and can discover');
select tests.ok(tests.count_rows(format('select * from public.track_record_for_share(%L)', current_setting('t.tok'))) = 0, 'the shared link opens (no loans yet)');
select set_config('t.i', public.request_introduction('00000000-0000-0000-0000-00000000aaaa', 'Please may I hear more?')::text, true);
select pg_temp.act('c3');
select tests.ok(tests.count_rows('select * from public.findable_investors()') = 1, 'an approved operator finds an approved investor');
reset role;
update public.platform_switches set enabled = false where key = 'listings';
set local role authenticated;
select pg_temp.act('a1', 'aal1');
select tests.ok(pg_temp.seen() = 0, 'approval does not override the switch');
reset role;
update public.platform_switches set enabled = true where key = 'listings';

-- A check runs out: discovery stops by itself, and so does a new acceptance.
update public.application_checks set checked_at = now() - interval '7 months' where kind = 'proof_of_funds' and application_id = current_setting('t.a')::uuid;
set local role authenticated;
select tests.ok((select status = 'expired' and not approved from public.my_applications()), 'expired');
select tests.ok(pg_temp.seen() = 0, 'sees nothing again');
select tests.ok((select other_name is null and other_company is null and other_id is null and listing_title = 'A development' from public.my_introductions()), 'an unanswered introduction does not name them');
select tests.ok((select count(*) from public.introduction_messages) = 1, 'but their own note is still theirs');
select pg_temp.act('c3');
select tests.throws(format('select public.change_introduction(%L, ''accept'')', current_setting('t.i')), 'no introduction to someone whose checks ran out', '42501');
select tests.ok(tests.count_rows('select * from public.findable_investors()') = 0, 'nor found');
select pg_temp.act('a1', 'aal1');
select public.submit_application('investor');
select tests.throws('select public.submit_application(''investor'')', 'one renewal at a time', '22023');
select pg_temp.act('e5');
select public.record_application_check(current_setting('t.a')::uuid, 'proof_of_funds', 'passed', 'video_call', 'Statement shown again. Nothing kept.');
select pg_temp.act('c3');
select public.change_introduction(current_setting('t.i')::uuid, 'accept');

-- Changing what was checked undoes the check.
select pg_temp.act('a1', 'aal1');
select tests.ok(pg_temp.seen() > 0, 'renewed');
select public.save_member_details('Alice Somebody-Else', '+447700900123', 'United Kingdom', '1 Made Up Street, Leeds');
select tests.ok((select status = 'expired' from public.my_applications()), 'a new legal name has to be checked');
-- But an existing relationship is kept.
select tests.ok((select count(*) from public.live_listings()) = 0, 'nobody new');
select tests.ok((select count(*) from public.operator_public_profiles) = 1 and (select status = 'accepted' from public.my_introductions()), 'the operator they were introduced to stays');
select public.send_introduction_message(current_setting('t.i')::uuid, 'Still here');

-- Restricted, then appealed. The person who decided cannot hear the appeal.
select pg_temp.act('e5');
select public.record_application_check(current_setting('t.a')::uuid, k, 'passed', 'video_call', 'Shown on a video call. Nothing kept.') from unnest('{identity,residency,proof_of_funds}'::text[]) k;
select public.decide_application(current_setting('t.a')::uuid, 'restrict', 'We could not confirm the source of funds.');
select pg_temp.act('a1', 'aal1');
select tests.ok((select status = 'restricted' and reason like 'We could%' from public.my_applications()) and (select count(*) from public.live_listings()) = 0, 'told why, and stopped');
select public.answer_application('investor', 'appeal', 'The money is from a house sale last year.');
select pg_temp.act('e5');
select tests.throws(format('select public.decide_application(%L, ''refuse'', ''I still think so.'')', current_setting('t.a')), 'someone else hears it', '42501');
select pg_temp.act('d4');
select public.decide_application(current_setting('t.a')::uuid, 'refuse', 'We looked again and could not confirm it.');
select pg_temp.act('a1', 'aal1');
select tests.throws('select public.answer_application(''investor'', ''appeal'', ''Please look at it a third time.'')', 'one appeal', '22023');
select tests.throws('select public.submit_application(''investor'')', 'no applying again straight away', '22023');

-- The copy of their data has it; closing the account removes it.
select tests.ok(public.export_my_data() -> 'details_for_checks' ->> 'legal_name' = 'Alice Somebody-Else' and jsonb_array_length(public.export_my_data() -> 'applications') = 1, 'in their copy');
reset role;
select public.close_account(:'ALICE');
select tests.ok(not exists (select 1 from public.member_details where user_id = :'ALICE') and not exists (select 1 from public.member_applications where user_id = :'ALICE')
  and not exists (select 1 from public.application_checks where application_id = current_setting('t.a')::uuid), 'gone on closing');
-- A made-up check stops counting the moment a login is no longer a test login, and never opens a real member's link.
select tests.approve('00000000-0000-0000-0000-0000000000b2', 'investor', 'test');
select tests.ok(not public.member_approved('00000000-0000-0000-0000-0000000000b2', 'investor'), 'made-up checks do not approve a real member');
insert into public.sandbox_members (user_id) values ('00000000-0000-0000-0000-0000000000b2');
select tests.ok(public.member_approved('00000000-0000-0000-0000-0000000000b2', 'investor'), 'they do for a test login');
set local role authenticated;
select pg_temp.act('b2');
select tests.throws(format('select * from public.track_record_for_share(%L)', current_setting('t.tok')), 'who still cannot open a real link', 'P0002');
reset role;
-- Suspended operators vanish however well checked.
insert into public.member_suspensions (user_id, reason) values (:'OLIVIA', 'A made-up reason');
select tests.ok(not public.member_approved(:'OLIVIA', 'operator'), 'suspended is not approved');
