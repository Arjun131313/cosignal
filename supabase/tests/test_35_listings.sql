-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- Listings: private drafts, staff checks, permanent history, and OFF for real members until the switch is on.
select tests.approve('00000000-0000-0000-0000-0000000000a1', 'investor'), tests.approve('00000000-0000-0000-0000-0000000000b2', 'investor'), tests.approve('00000000-0000-0000-0000-0000000000c3', 'operator');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
set local request.jwt.claims = '{"aal":"aal1"}';

-- Two-step sign-in is needed even through the API.
select tests.throws('insert into public.listings (title) values (''No second step'')', 'operator without aal2 cannot draft', '42501');
set local request.jwt.claims = '{"aal":"aal2"}';
insert into public.listings (title) values ('Six-bed HMO, Long Eaton (fictional)');
select set_config('t.l', (select id::text from public.listings), true);
select tests.throws('insert into public.listings (title, status) values (''x'', ''published'')', 'cannot publish directly', '42501');
select tests.throws('update public.listings set status = ''published''', 'cannot change status directly', '42501');
select tests.throws('update public.listings set operator_id = ''00000000-0000-0000-0000-0000000000a1''', 'cannot reassign', '42501');
select tests.throws(format('select public.change_listing(%L, ''submit'')', current_setting('t.l')), 'incomplete draft refused', '22023');

update public.listings set strategy='HMO', property_type='Terraced house', town='Long Eaton', region='East Midlands',
  purchase_price=190000, works_budget=85000, other_costs=25000, finished_value=380000, operator_contribution=60000, smallest_loan=20000, duration_months=15,
  summary='Guaranteed 12% returns';
select tests.ok((select funding_sought from public.listings) = 240000, 'funding is worked out from costs');
select tests.throws('update public.listings set funding_sought = 5', 'funding cannot be typed');
select tests.throws(format('select public.change_listing(%L, ''submit'')', current_setting('t.l')), 'return claims refused', '22023');
update public.listings set summary='A four-bed terrace converted into a licensed HMO.';

-- Staff cannot see a draft; investors cannot see it either.
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d4';
select tests.ok((select count(*) from public.listings) = 0, 'drafts are private from staff');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select public.change_listing(current_setting('t.l')::uuid, 'submit');
select tests.ok((select as_sent ->> 'purchase_price' from public.listing_events where kind = 'submitted') = '190000', 'figures kept as sent');
select tests.ok(tests.affected('update public.listings set purchase_price = 1') = 0, 'cannot edit while being checked');
select tests.throws(format('select public.review_listing(%L, ''published'', ''looks fine to me'')', current_setting('t.l')), 'operators cannot publish their own', '42501');

-- Staff need two-step sign-in, a reason, and see company facts.
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d4';
set local request.jwt.claims = '{"aal":"aal1"}';
select tests.ok((select count(*) from public.listing_review_queue()) = 0, 'staff without aal2 see no queue');
select tests.throws(format('select public.review_listing(%L, ''published'', ''Checked papers'')', current_setting('t.l')), 'staff need aal2', '42501');
set local request.jwt.claims = '{"aal":"aal2"}';
select tests.ok((select company_name from public.listing_review_queue()) = 'Olivia Homes Ltd', 'queue shows company');
select tests.throws(format('select public.review_listing(%L, ''published'', '''')', current_setting('t.l')), 'reason needed', '22023');
select public.review_listing(current_setting('t.l')::uuid, 'published', 'Title and valuation seen (fictional).');

-- Switch off: a real investor sees nothing, by any route.
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select tests.ok((select count(*) from public.live_listings()) = 0, 'switch off: nothing shown');
select tests.ok((select count(*) from public.listings) = 0, 'table hidden from investors');
select tests.ok((select count(*) from public.listing_events) = 0, 'history hidden from investors');
select tests.ok((select not listings and not introductions and not sandbox from public.my_feature_access()), 'features off by default');
select tests.throws('update public.platform_switches set enabled = true', 'members cannot flip the switch', '42501');
select tests.throws('insert into public.sandbox_members (user_id) values (auth.uid())', 'members cannot join the sandbox', '42501');
select tests.throws('select public.feature_open_with(''listings'', auth.uid())', 'cannot probe who is in the sandbox', '42501');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d4';
select tests.throws('update public.platform_switches set enabled = true', 'staff cannot flip the switch', '42501');

-- Sandbox: fictional members see each other, never real members, and the reverse.
reset role;
insert into public.sandbox_members (user_id) values ('00000000-0000-0000-0000-0000000000a1');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select tests.ok((select count(*) from public.live_listings()) = 0, 'sandbox investor does not see a real operator');
reset role;
insert into public.sandbox_members (user_id) values ('00000000-0000-0000-0000-0000000000c3');
set local role authenticated;
select tests.ok((select funding_sought from public.live_listings()) = 240000, 'sandbox pair see each other with the switch off');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
reset role;
set local role service_role;
update public.platform_switches set enabled = true where key = 'listings';
reset role;
set local role authenticated;
select tests.ok((select count(*) from public.live_listings()) = 0, 'real investor never sees a sandbox listing, even switched on');
reset role;
delete from public.sandbox_members;
set local role authenticated;
select tests.ok((select count(*) from public.live_listings()) = 1, 'switched on: real investor sees the published listing');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000f6';
select tests.ok((select count(*) from public.live_listings()) = 0, 'members without the investor role see none');

-- Reports: only on something you can see; staff can take a listing down.
select tests.throws(format('select public.report_listing(%L, ''Looks wrong to me'')', current_setting('t.l')), 'cannot report what you cannot see', 'P0002');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select public.report_listing(current_setting('t.l')::uuid, 'The photos are of my house (fictional).');
select tests.ok((select count(*) from public.content_reports) = 0, 'members cannot read reports');
select tests.throws('select public.decide_report(gen_random_uuid(), ''removed'', ''because'')', 'members cannot answer reports', '42501');
savepoint before_removal;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d4';
select public.decide_report((select id from public.content_reports), 'removed', 'Misleading; taken down (fictional).');
select tests.throws('select public.decide_report((select id from public.content_reports), ''no_action'', ''again'')', 'answered once', 'P0002');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select tests.ok((select count(*) from public.live_listings()) = 0, 'removed listing is gone at once');
select tests.ok((select kind from public.notifications) = 'report_answered', 'reporter is told');
rollback to savepoint before_removal;

-- Notification holds no content; owner reads only their own.
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c3';
select tests.ok((select kind from public.notifications) = 'listing_published', 'operator is told');
select public.mark_notifications_read();
select tests.ok((select read_at is not null from public.notifications), 'marked read');
select tests.throws('select public.notify_member(auth.uid(), ''fake_kind'', null)', 'members cannot make notifications', '42501');

-- Take down, edit, needs checks again; history stays.
select tests.throws(format('select public.change_listing(%L, ''submit'')', current_setting('t.l')), 'published cannot be resubmitted', '22023');
select public.change_listing(current_setting('t.l')::uuid, 'take_down');
select tests.ok((select status from public.listings) = 'draft', 'back to draft');
select tests.ok((select count(*) from public.listing_events) = 3, 'history kept');
select tests.ok(tests.affected('delete from public.listings') = 0, 'a listing that was ever sent cannot be deleted');
insert into public.listings (title) values ('Never sent');
select tests.ok(tests.affected('delete from public.listings where title = ''Never sent''') = 1, 'an unsent draft can be deleted');
-- A password-only session of someone with two-step sign-in on gets nothing.
reset role;
insert into auth.mfa_factors (user_id, status) values ('00000000-0000-0000-0000-0000000000a1', 'verified');
set local role authenticated;
set local request.jwt.claims = '{"aal":"aal1"}';
select tests.ok((select count(*) from public.listings) = 0, 'operator password-only session reads nothing');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select tests.ok(not public.strong_session(), 'investor with a factor needs the second step');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
select tests.ok(public.strong_session(), 'investor without a factor is fine');
-- Erasure: deleting an operator's login does not get stuck on their listing.
reset role;
delete from public.companies;
delete from auth.users where id = '00000000-0000-0000-0000-0000000000c3';
select tests.ok((select operator_id is null from public.listings), 'listing no longer points at the person');
select tests.throws('delete from public.listing_events', 'history is append-only', '42501');
set local role anon;
select tests.throws('select * from public.live_listings()', 'signed out sees nothing', '42501');
