-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- Introductions: off for real members, mutual acceptance, names hidden until then, private messages, document room.
insert into public.sandbox_members (user_id) values ('00000000-0000-0000-0000-0000000000a1'), ('00000000-0000-0000-0000-0000000000c3');
insert into public.listings (id, operator_id, status, title, town, purchase_price, finished_value, published_at)
values ('00000000-0000-0000-0000-00000000aaaa', '00000000-0000-0000-0000-0000000000c3', 'draft', 'Test HMO (fictional)', 'Long Eaton', 100000, 200000, null);
create function pg_temp.act(who text, aal text default 'aal2') returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000' || who, true),
         set_config('request.jwt.claims', '{"aal":"' || aal || '"}', true) $$;
grant execute on function pg_temp.act(text, text) to public;
select tests.approve('00000000-0000-0000-0000-0000000000a1', 'investor'), tests.approve('00000000-0000-0000-0000-0000000000b2', 'investor'), tests.approve('00000000-0000-0000-0000-0000000000c3', 'operator');
set local role authenticated;
\set L '00000000-0000-0000-0000-00000000aaaa'

-- Files: only the operator, only while editing, only PDFs, and never ready until server code says so.
select pg_temp.act('c3', 'aal1');
select tests.throws('select public.add_listing_file(''00000000-0000-0000-0000-00000000aaaa'', ''Valuation'', ''v.pdf'', 10)', 'files need two-step sign-in', '42501');
select pg_temp.act('c3');
select tests.throws('select public.add_listing_file(''00000000-0000-0000-0000-00000000aaaa'', ''Valuation'', ''v.exe'', 10)', 'PDF only', '22023');
select tests.throws('select public.add_listing_file(''00000000-0000-0000-0000-00000000aaaa'', ''Valuation'', ''../v.pdf'', 10)', 'no paths in names', '22023');
select tests.throws('select public.add_listing_file(''00000000-0000-0000-0000-00000000aaaa'', ''Passport'', ''v.pdf'', 10)', 'no identity papers', '22023');
select tests.throws('select public.add_listing_file(''00000000-0000-0000-0000-00000000aaaa'', ''Valuation'', ''v.pdf'', 10485761)', '10 MB limit', '22023');
select set_config('t.f', (select file_id::text from public.add_listing_file(:'L', 'Valuation', 'valuation.pdf', 1000)), true);
select set_config('t.g', (select file_id::text from public.add_listing_file(:'L', 'Other', 'unused.pdf', 1000)), true);
select tests.throws(format('select public.open_listing_file(%L)', current_setting('t.f')), 'not ready yet', 'P0002');
select tests.throws(format('select public.listing_file_checked(%L, 5)', current_setting('t.f')), 'members cannot mark a file checked', '42501');
select pg_temp.act('a1');
select tests.throws('select public.add_listing_file(''00000000-0000-0000-0000-00000000aaaa'', ''Valuation'', ''v.pdf'', 10)', 'not your listing', '42501');
reset role; set local role service_role;
select public.listing_file_checked(current_setting('t.f')::uuid, 1234);
select public.listing_file_checked(current_setting('t.g')::uuid, 1234);
select tests.throws('select body from public.introduction_messages', 'server key cannot read messages', '42501');
reset role; set local role authenticated;
select pg_temp.act('c3');
select tests.ok(public.open_listing_file(current_setting('t.f')::uuid) = '00000000-0000-0000-0000-00000000aaaa/' || current_setting('t.f') || '.pdf', 'operator opens own file');
select tests.ok(public.remove_listing_file(current_setting('t.g')::uuid) is not null, 'remove returns the path');
select tests.throws(format('select public.open_listing_file(%L)', current_setting('t.g')), 'removed files cannot be opened', 'P0002');
select tests.ok(public.remove_listing_file(current_setting('t.g')::uuid) is not null, 'removing can be repeated');
reset role; set local role service_role;
select public.listing_file_purged(current_setting('t.g')::uuid);
reset role;
select tests.ok((select count(*) from public.listing_files) = 1, 'an unopened deleted file leaves nothing');
select tests.ok((select not public and file_size_limit = 10485760 and allowed_mime_types = array['application/pdf'] from storage.buckets where id = 'listing-files'), 'store is private, PDF only');

update public.listings set status = 'published', published_at = now();
set local role authenticated;
select tests.throws('select public.add_listing_file(''00000000-0000-0000-0000-00000000aaaa'', ''Valuation'', ''v.pdf'', 10)', 'no files added after checks', '42501');
select tests.throws(format('select public.remove_listing_file(%L)', current_setting('t.f')), 'no files removed after checks', '42501');

-- Findable is a choice, and shows no name.
select tests.ok((select count(*) from public.findable_investors()) = 0, 'nobody findable by default');
select pg_temp.act('a1', 'aal1');
insert into public.investor_preferences (findable, strategies, regions) values (true, '{HMO}', '{Wales}');
select tests.throws('update public.investor_preferences set ref = ''INV-ME''', 'reference cannot be chosen', '42501');
select tests.ok((select count(*) from public.findable_investors()) = 0, 'investors cannot list investors');
select pg_temp.act('c3');
select tests.ok((select ref like 'INV-%' and identity_checked_at is not null from public.findable_investors()), 'operator sees the reference and the check');
select tests.ok((select count(*) from public.investor_preferences) = 0, 'operator cannot read the table');
select set_config('t.ref', (select ref from public.findable_investors()), true);
select pg_temp.act('c3', 'aal1');
select tests.ok((select count(*) from public.findable_investors()) = 0, 'needs two-step sign-in');

-- Real members: refused while the switch is off.
select pg_temp.act('b2');
select tests.throws('select public.request_introduction(''00000000-0000-0000-0000-00000000aaaa'', ''Please may I hear more?'')', 'real investor cannot ask', 'P0002');

-- Asking: the asker cannot accept; the operator does not see the name.
select pg_temp.act('a1', 'aal1');
select tests.throws('select public.request_introduction(''00000000-0000-0000-0000-00000000aaaa'', ''Hi'')', 'a real note is needed', '22023');
select tests.throws('select public.open_introduction(l, auth.uid(), ''operator'', ''skipping the checks'') from public.listings l', 'internal function closed', '42501');
select set_config('t.i', public.request_introduction(:'L', 'Please may I hear more about this?')::text, true);
select tests.throws('select public.request_introduction(''00000000-0000-0000-0000-00000000aaaa'', ''Asking again already'')', 'one open at a time', '22023');
select tests.throws(format('select public.change_introduction(%L, ''accept'')', current_setting('t.i')), 'asker cannot accept', '42501');
select tests.throws(format('select public.send_introduction_message(%L, ''hello'')', current_setting('t.i')), 'no messages before acceptance', '22023');
select tests.throws(format('select public.open_listing_file(%L)', current_setting('t.f')), 'no files before acceptance', 'P0002');
select tests.throws('select * from public.introductions', 'table is closed', '42501');
select pg_temp.act('c3');
select tests.ok((select other_name is null and other_id is null and investor_ref = current_setting('t.ref') and side = 'operator' from public.my_introductions()), 'name hidden before acceptance');
select tests.ok((select body from public.introduction_messages) like 'Please may%', 'the note is readable by the side asked');
select tests.ok((select count(*) from public.notifications where kind = 'introduction_requested') = 1, 'operator told');
select tests.throws(format('select public.change_introduction(%L, ''withdraw'')', current_setting('t.i')), 'only the asker withdraws', '42501');
select pg_temp.act('c3', 'aal1');
select tests.ok((select count(*) from public.my_introductions()) = 0, 'operator password-only session sees nothing');
select tests.ok((select count(*) from public.introduction_messages) = 0, 'nor messages');
select tests.throws(format('select public.change_introduction(%L, ''accept'')', current_setting('t.i')), 'nor can they accept', '42501');
select pg_temp.act('c3');
select public.change_introduction(current_setting('t.i')::uuid, 'accept');
select tests.ok((select other_name = 'Alice Investor' from public.my_introductions()), 'name shown after acceptance');

-- Messages: two sides only.
select public.send_introduction_message(current_setting('t.i')::uuid, 'Thanks. The valuation is in the document room.');
select public.send_introduction_message(current_setting('t.i')::uuid, 'Second message');
select tests.throws('insert into public.introduction_messages (introduction_id, sender, body) select introduction_id, ''investor'', ''fake'' from public.introduction_messages limit 1', 'cannot write as the other side', '42501');
select pg_temp.act('a1', 'aal1');
select tests.ok((select count(*) from public.introduction_messages) = 3, 'investor reads all');
select tests.ok((select count(*) from public.notifications where kind = 'introduction_message') = 1, 'one unread notice, not one per message');
select tests.ok((select other_name = 'Olivia Operator' and other_company = 'Olivia Homes Ltd' from public.my_introductions()), 'investor sees who');
select pg_temp.act('d4');
select tests.ok((select count(*) from public.introduction_messages) = 0, 'staff cannot read messages');
select tests.ok((select count(*) from public.my_introductions()) = 0, 'staff have no introductions');
select tests.throws(format('select public.report_introduction(%L, null, ''let me look'')', current_setting('t.i')), 'staff cannot report their way in', 'P0002');
select pg_temp.act('b2');
select tests.ok((select count(*) from public.introduction_messages) = 0, 'strangers cannot read messages');
select tests.throws(format('select public.change_introduction(%L, ''end'')', current_setting('t.i')), 'strangers cannot act', 'P0002');
select tests.throws(format('select public.open_listing_file(%L)', current_setting('t.f')), 'strangers cannot open files', 'P0002');

-- Document room: a view is logged for the operator to see.
select pg_temp.act('a1', 'aal1');
select tests.ok((select file_name = 'valuation.pdf' and last_opened_at is null from public.introduction_files(current_setting('t.i')::uuid)), 'room lists the file');
select tests.ok(public.open_listing_file(current_setting('t.f')::uuid) is not null, 'investor opens it');
select tests.throws('select * from public.listing_file_views', 'log is closed', '42501');
select pg_temp.act('c3');
select tests.ok((select last_opened_at is not null from public.introduction_files(current_setting('t.i')::uuid)), 'operator sees it was opened');
-- Taken down to edit: closed to the investor until checked again.
savepoint edit;
select public.change_listing(:'L', 'take_down');
select pg_temp.act('a1', 'aal1');
select tests.throws(format('select public.open_listing_file(%L)', current_setting('t.f')), 'closed while being edited', 'P0002');
rollback to edit;

-- The checklist is the investor's alone.
select pg_temp.act('a1', 'aal1');
insert into public.introduction_checklist (introduction_id, item) values (current_setting('t.i')::uuid, 'legal');
select tests.ok((select count(*) from public.introduction_checklist) = 1, 'investor ticks');
select pg_temp.act('c3');
select tests.ok((select count(*) from public.introduction_checklist) = 0, 'operator cannot see it');
select tests.throws(format('insert into public.introduction_checklist (introduction_id, item) values (%L, ''risk'')', current_setting('t.i')), 'operator cannot tick it', '42501');

-- Reports: only the other side's words, copied for staff, and staff can blank them.
select set_config('t.m', (select max(id)::text from public.introduction_messages), true);
select tests.throws(format('select public.report_introduction(%L, %s, ''my own message'')', current_setting('t.i'), current_setting('t.m')), 'cannot report yourself', 'P0002');
select pg_temp.act('a1', 'aal1');
select public.report_introduction(current_setting('t.i')::uuid, current_setting('t.m')::bigint, 'This is unpleasant (fictional).');
select pg_temp.act('d4');
select tests.ok((select quoted = 'Second message' and target_type = 'message' from public.content_reports), 'staff see only the reported words');
select public.decide_report((select id from public.content_reports), 'removed', 'Unpleasant (fictional).');
select pg_temp.act('a1', 'aal1');
select tests.ok((select body = '' and removed_at is not null from public.introduction_messages where id = current_setting('t.m')::bigint), 'message blanked');

-- Ending stops messages and files; the record stays.
select public.change_introduction(current_setting('t.i')::uuid, 'end');
select tests.throws(format('select public.send_introduction_message(%L, ''one more'')', current_setting('t.i')), 'no messages after ending', '22023');
select tests.throws(format('select public.open_listing_file(%L)', current_setting('t.f')), 'no files after ending', 'P0002');
select tests.ok((select status = 'ended' from public.my_introductions()), 'record kept');

-- Operator asks by reference; a no is final for that development.
select pg_temp.act('c3');
select tests.throws(format('select public.invite_investor(%L, ''INV-NOBODY'', ''Would you like to talk?'')', :'L'), 'unknown reference', 'P0002');
select set_config('t.j', public.invite_investor(:'L', current_setting('t.ref'), 'Would you like to talk about this?')::text, true);
select tests.throws(format('select public.change_introduction(%L, ''accept'')', current_setting('t.j')), 'operator cannot accept own ask', '42501');
select pg_temp.act('a1', 'aal1');
select public.change_introduction(current_setting('t.j')::uuid, 'decline');
select pg_temp.act('c3');
select tests.throws(format('select public.invite_investor(%L, %L, ''Please reconsider this'')', :'L', current_setting('t.ref')), 'no asking again after a no', '22023');
select tests.ok((select count(*) from public.my_introductions() where status = 'declined' and other_name is null) = 1, 'name stays hidden after a no');

-- A closed account leaves the other side's record readable, as "Former member".
reset role;
delete from public.sandbox_members where user_id = '00000000-0000-0000-0000-0000000000c3';
set local role authenticated;
select tests.ok((select count(*) from public.my_introductions()) = 0, 'switched off means hidden');
reset role;
insert into public.sandbox_members (user_id) values ('00000000-0000-0000-0000-0000000000c3');
update public.introductions set investor_id = null;
set local role authenticated;
select tests.ok((select count(*) from public.my_introductions() where other_name = 'Former member') = 1, 'former member');
