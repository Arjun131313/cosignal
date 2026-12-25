-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- Questions before accepting, stages, marks, meetings, papers, blocking and the operator's own list.
create function pg_temp.act(who text, aal text default 'aal2') returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000' || who, true),
         set_config('request.jwt.claims', '{"aal":"' || aal || '"}', true) $$;
grant execute on function pg_temp.act(text, text) to public;
\set ALICE '00000000-0000-0000-0000-0000000000a1'
\set BEN '00000000-0000-0000-0000-0000000000b2'
\set OLIVIA '00000000-0000-0000-0000-0000000000c3'
\set L1 '00000000-0000-0000-0000-00000000aa01'
\set L2 '00000000-0000-0000-0000-00000000aa02'
\set F1 '00000000-0000-0000-0000-00000000bb01'
\set F2 '00000000-0000-0000-0000-00000000bb02'

update public.platform_switches set enabled = true where key in ('listings', 'introductions', 'verification');
insert into public.listings (id, operator_id, status, title, summary, town, region, strategy, property_type, purchase_price, finished_value, operator_contribution, smallest_loan, duration_months)
values (:'L1', :'OLIVIA', 'published', 'Seven-bed in Sneinton', 'Words', 'Nottingham', 'East Midlands', 'HMO', 'Terraced house', 200000, 300000, 50000, 10000, 12),
       (:'L2', :'OLIVIA', 'published', 'Six-bed in Derby', 'Words', 'Derby', 'East Midlands', 'HMO', 'Terraced house', 200000, 300000, 50000, 10000, 12);
insert into public.listing_files (id, listing_id, kind, file_name, storage_path, size_bytes, ready_at, on_request, created_at)
values (:'F1', :'L1', 'Valuation', 'valuation.pdf', 'x/1.pdf', 10, now(), false, now() - interval '1 day'), (:'F2', :'L1', 'Title', 'title.pdf', 'x/2.pdf', 10, now(), true, now() - interval '1 day');
insert into public.investor_preferences (user_id, findable, strategies, regions, amount_max) values (:'ALICE', true, '{HMO}', '{East Midlands}', 20000), (:'BEN', true, '{HMO}', '{}', 50000);
select tests.approve(:'OLIVIA', 'operator');
select tests.approve(:'ALICE', 'investor');
select tests.approve(:'BEN', 'investor');

set local role authenticated;
select pg_temp.act('a1', 'aal1');
select tests.throws('select public.request_introduction(''00000000-0000-0000-0000-00000000aa01'', ''I like this one a lot'', ''{amount}'')', 'an amount can never be shared', '22023');
select set_config('t.i', public.request_introduction(:'L1', 'I would like to know more', '{strategies,months}')::text, true);
select tests.throws(format('select public.send_introduction_message(%L, ''hello'')', current_setting('t.i')), 'no messages before an answer', '22023');
select tests.throws(format('select public.propose_meeting(%L, ''call'', now() + interval ''1 day'', 30, '''', '''')', current_setting('t.i')), 'nor meetings', '22023');

select pg_temp.act('c3');
select tests.ok((select shared = '{"months":[6,24],"strategies":["HMO"]}' and other_name is null and unread = 1 from public.my_introductions()), 'the operator sees what was ticked and no more');
select tests.ok((select not named and label like 'Investor INV-%' and stage = 'new' and developments = '{Seven-bed in Sneinton}' from public.my_contacts()), 'on their list by reference only');
select tests.throws('select investor_id from public.operator_contacts', 'and cannot look up who it is', '42501');
select public.send_introduction_message(current_setting('t.i')::uuid, 'Have you lent on an HMO before?');
select tests.ok((select question_open from public.my_introductions()), 'more information wanted');
select public.send_introduction_message(current_setting('t.i')::uuid, 'Second question');
select public.send_introduction_message(current_setting('t.i')::uuid, 'Third question');
select tests.throws(format('select public.send_introduction_message(%L, ''Fourth question'')', current_setting('t.i')), 'three questions at most', '22023');

select pg_temp.act('a1', 'aal1');
select public.send_introduction_message(current_setting('t.i')::uuid, 'Yes, twice', (select min(id) from public.introduction_messages where kind = 'question'));
select tests.throws(format('select public.send_introduction_message(%L, ''And again'', %s)', current_setting('t.i'), (select min(id) from public.introduction_messages where kind = 'question')), 'one answer each', '22023');
select tests.ok((select count(*) = 1 from public.notifications where kind = 'introduction_question'), 'one notice for three questions');
select public.mark_introduction(current_setting('t.i')::uuid, 'read');
select tests.ok((select unread = 0 from public.my_introductions()) and (select bool_and(read_at is not null) from public.notifications where kind = 'introduction_question'), 'read');

select pg_temp.act('c3');
select public.change_introduction(current_setting('t.i')::uuid, 'accept');
select tests.ok((select not question_open and they_read_up_to > 0 and stage = 'new' from public.my_introductions()), 'accepting closes the questions; read marks are shown');
select tests.ok((select named and label = 'Alice Investor' from public.my_contacts()), 'the name after acceptance');

-- Papers
select pg_temp.act('a1', 'aal1');
select tests.ok((select bool_and(open_to_investor = (kind = 'Valuation')) and bool_and(times_opened = 0) and count(*) = 2 from public.introduction_files(current_setting('t.i')::uuid)), 'one open, one on request');
select tests.throws('select public.open_listing_file(''00000000-0000-0000-0000-00000000bb02'')', 'on request means closed', 'P0002');
select tests.throws(format('select public.mark_file_reviewed(%L, %L, ''reviewed'', '''')', current_setting('t.i'), :'F1'), 'cannot mark what was never opened', '22023');
select public.open_listing_file(:'F1');
select tests.ok((select my_state is null and times_opened = 1 from public.introduction_files(current_setting('t.i')::uuid) where kind = 'Valuation'), 'opened is not reviewed');
select public.mark_file_reviewed(current_setting('t.i')::uuid, :'F1', 'contents_reviewed', 'Values look high');
select public.send_introduction_message(current_setting('t.i')::uuid, 'Who paid for this valuation?', null, :'F1');
select public.send_introduction_message(current_setting('t.i')::uuid, 'Could I see the quotes?', null, null, 'Contractor quotes');
select tests.throws(format('select public.send_introduction_message(%L, ''Again'', null, null, ''Contractor quotes'')', current_setting('t.i')), 'asked once', '22023');
select tests.throws(format('select public.send_introduction_message(%L, ''x'', null, null, ''Passport'')', current_setting('t.i')), 'never identity papers', '22023');
insert into public.introduction_checklist (introduction_id, item, answer) values (current_setting('t.i')::uuid, 'legal', 'skipped'), (current_setting('t.i')::uuid, 'visit', 'more_wanted');
select tests.throws(format('select public.set_file_access(%L, %L, true)', current_setting('t.i'), :'F2'), 'only the operator opens a paper', '42501');

select pg_temp.act('c3');
select tests.ok((select question_open and my_state is null and my_note is null from public.introduction_files(current_setting('t.i')::uuid) where kind = 'Valuation'), 'the operator sees the question, never what was marked');
select tests.ok((select count(*) from public.introduction_checklist) = 0, 'nor the checklist');
select public.send_introduction_message(current_setting('t.i')::uuid, 'We did', (select id from public.introduction_messages where kind = 'file_question'));
select public.settle_file_request((select id from public.introduction_messages where kind = 'file_request'), 'not_available');
select tests.ok((select not question_open from public.introduction_files(current_setting('t.i')::uuid) where kind = 'Valuation') and (select settled_as = 'not_available' from public.introduction_messages where kind = 'file_request'), 'answered');
select public.set_file_access(current_setting('t.i')::uuid, :'F2', true);
select public.set_file_access(current_setting('t.i')::uuid, :'F1', false);
select pg_temp.act('a1', 'aal1');
select tests.ok(public.open_listing_file(:'F2') = 'x/2.pdf', 'let in');
select tests.throws('select public.open_listing_file(''00000000-0000-0000-0000-00000000bb01'')', 'and shut out', 'P0002');

-- Stages: agreed needs both
select public.set_introduction_stage(current_setting('t.i')::uuid, 'diligence');
select public.set_introduction_stage(current_setting('t.i')::uuid, 'agreed');
select tests.ok((select stage = 'diligence' and i_agreed and not they_agreed from public.my_introductions()), 'one side only');
select public.propose_meeting(current_setting('t.i')::uuid, 'viewing', now() + interval '3 days', 60, 'At the property', '');
select tests.throws(format('select public.answer_meeting(%L, ''accept'')', (select id from public.introduction_meetings)), 'cannot accept their own', '42501');
select public.mark_introduction(current_setting('t.i')::uuid, 'pin');
select public.mark_introduction(current_setting('t.i')::uuid, 'mute');
select tests.ok((select count(*) from public.search_introduction_messages('VALUATION')) = 1 and (select count(*) from public.search_introduction_messages('%%')) = 0, 'search is plain words');
select pg_temp.act('c3');
select tests.ok((select not i_agreed and they_agreed and not pinned and not muted from public.my_introductions()), 'marks are private');
select public.answer_meeting((select id from public.introduction_meetings), 'accept');
select tests.ok((select next_meeting_at is not null from public.my_introductions()), 'in the diary');
select tests.ok((select count(*) from public.introduction_events) = 4, 'asked, accepted, stage, agreed');
reset role;
delete from public.notifications;
set local role authenticated;
select pg_temp.act('c3');
select public.send_introduction_message(current_setting('t.i')::uuid, 'Quiet please');
reset role;
select tests.ok(not exists (select 1 from public.notifications), 'muted: no notice');
set local role authenticated;

-- The operator's own list
select public.save_contact((select id from public.my_contacts()), 'diligence', current_date + 7, '{HMO, HMO , Derby}');
select public.add_contact_note((select id from public.my_contacts()), 'task', 'Send the quotes', current_date + 2);
select tests.ok((select stage = 'diligence' and tags = '{Derby,HMO}' and open_tasks = 1 from public.my_contacts()), 'saved');
select tests.ok(jsonb_array_length(public.export_my_data() -> 'investors_you_deal_with' -> 0 -> 'notes') = 1, 'in the copy of their data');
select set_config('t.c', (select id::text from public.my_contacts()), true);
select pg_temp.act('a1', 'aal1');
select tests.ok((select count(*) from public.operator_contact_notes) = 0, 'the investor cannot read it');
select tests.throws(format('select public.add_contact_note(%L, ''note'', ''x'')', current_setting('t.c')), 'nor write to it', '42501');

-- A known lender who also asks by reference stays two separate people until accepted
reset role;
insert into public.deals (title, created_by, creator_side, operator_id, investor_id, status) values ('Bens loan', :'OLIVIA', 'operator', :'OLIVIA', :'BEN', 'active');
set local role authenticated;
select pg_temp.act('b2', 'aal1');
select set_config('t.b', public.request_introduction(:'L1', 'May I ask about this project')::text, true);
select pg_temp.act('c3');
select tests.ok((select they_read_up_to = 0 and contact_id = (select id from public.my_contacts() where label like 'Investor INV-%') from public.my_introductions() where id = current_setting('t.b')::uuid), 'the request leads to the reference, not the name');
select tests.ok((select introductions = 0 and developments = '{}' and cardinality(loan_ids) = 1 from public.my_contacts() where named and id not in (select contact_id from public.my_introductions())), 'the lender shows nothing about it');
select public.add_contact_note((select id from public.my_contacts() where not named), 'note', 'Kept when joined up');
select public.change_introduction(current_setting('t.b')::uuid, 'accept');
select tests.ok((select count(*) = 1 and bool_and(introductions = 1 and cardinality(loan_ids) = 1) from public.my_contacts() where cardinality(loan_ids) = 1) and (select count(*) from public.my_contacts() where not named) = 0
  and (select count(*) from public.operator_contact_notes where body = 'Kept when joined up') = 1, 'one entry after acceptance, notes and all');

-- A new version opens for nobody new
reset role;
update public.listings set status = 'changes_requested' where id = :'L1';
set local role authenticated;
select set_config('t.n', (select file_id::text from public.add_listing_file(:'L1', 'Valuation', 'valuation-2.pdf', 10, 'Surveyor', current_date, null, :'F1')), true);
select set_config('t.m', (select file_id::text from public.add_listing_file(:'L1', 'Title', 'title-2.pdf', 10, '', null, null, :'F2')), true);
reset role;
update public.listing_files set ready_at = now() where ready_at is null;
update public.listings set status = 'published' where id = :'L1';
set local role authenticated;
select pg_temp.act('a1', 'aal1');
select tests.throws(format('select public.open_listing_file(%L)', current_setting('t.n')), 'still shut out of the new version', 'P0002');
select tests.ok(public.open_listing_file(current_setting('t.m')::uuid) is not null and (select replaced from public.introduction_files(current_setting('t.i')::uuid) where id = :'F2'), 'still let in');
select pg_temp.act('b2', 'aal1');
select tests.throws(format('select public.open_listing_file(%L)', current_setting('t.m')), 'on request stays on request', 'P0002');

-- A loan started here belongs to these two people
select pg_temp.act('a1', 'aal1');
select set_config('t.d', (select deal_id::text from public.create_deal('Seven-bed in Sneinton', 'investor', 20000, 8, 12, current_date)), true);
select public.link_loan_to_introduction(current_setting('t.d')::uuid, current_setting('t.i')::uuid);
reset role;
select tests.throws(format('update public.introductions set listing_id = %L where id = %L', :'L2', current_setting('t.i')), 'the development never changes', '42501');
select tests.throws(format('select public.join_deal(d, %L, 20000, 8, 12, current_date) from public.deals d where id = %L', :'BEN', current_setting('t.d')), 'nobody else can join it', '42501');
set local role authenticated;

select pg_temp.act('c3');
select tests.throws('select public.block_other_side(''00000000-0000-0000-0000-00000000ffff'')', 'no such introduction', 'P0002');

-- Blocking
select pg_temp.act('a1', 'aal1');
select public.block_other_side(current_setting('t.i')::uuid);
select tests.ok((select status = 'ended' from public.my_introductions()) and (select count(*) from public.search_listings()) = 0, 'ended, and gone from the projects page');
select tests.ok((select status = 'cancelled' from public.introduction_meetings), 'and out of the diary');
select tests.ok((select label = 'Olivia Operator' from public.member_blocks), 'listed by the name they knew');
select tests.throws('select blocked_id from public.member_blocks', 'not by who it is', '42501');
select tests.throws(format('select public.request_introduction(%L, ''Please may I ask'')', :'L2'), 'cannot ask', 'P0002');
select tests.ok((select not listing_live and listing_title = 'Seven-bed in Sneinton' and other_name = 'Olivia Operator' from public.my_introductions()), 'the ended one still names them');
select pg_temp.act('c3');
select tests.ok((select count(*) from public.findable_investors()) = 1 and (select count(*) from public.member_blocks) = 0, 'cannot be found, and is not told');
select pg_temp.act('a1', 'aal1');
select public.unblock_member((select id from public.member_blocks));
select tests.ok((select count(*) from public.search_listings()) = 2, 'back again');

-- Closing the investor's account takes the operator's notes with it
reset role;
select public.close_account(:'ALICE');
select tests.ok(not exists (select 1 from public.operator_contacts where id = current_setting('t.c')::uuid) and (select shared is null from public.introductions where id = current_setting('t.i')::uuid), 'nothing private left behind');

-- The same words to a fourth person are refused
insert into auth.users (id, email) select ('00000000-0000-0000-0000-00000000cc0' || n)::uuid, 'made-up-' || n || '@example.test' from generate_series(1, 3) n;
with x as (
  insert into public.introductions (listing_id, investor_id, operator_id, investor_ref, started_by, status)
  select :'L2', ('00000000-0000-0000-0000-00000000cc0' || n)::uuid, :'OLIVIA', 'INV-' || n, 'operator', 'declined' from generate_series(1, 3) n returning id)
insert into public.introduction_messages (introduction_id, sender, body) select id, 'operator', 'Great project, ask me!' from x;
set local role authenticated;
select pg_temp.act('c3');
select tests.throws(format('select public.invite_investor(%L, %L, ''GREAT project - ask me'')', :'L2', (select ref from public.findable_investors())), 'no bulk messages', '22023');
select tests.ok(public.invite_investor(:'L2', (select ref from public.findable_investors()), 'You lend on six-beds in Derby, and this is one') is not null, 'a note written for them is fine');
