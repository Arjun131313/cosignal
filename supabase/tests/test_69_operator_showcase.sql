-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- Profile pictures, listing photos, profile addresses and reports about a profile.
create function pg_temp.act(who text, aal text default 'aal2') returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000' || who, true),
         set_config('request.jwt.claims', '{"aal":"' || aal || '"}', true) $$;
grant execute on function pg_temp.act(text, text) to public;
\set ALICE '00000000-0000-0000-0000-0000000000a1'
\set OLIVIA '00000000-0000-0000-0000-0000000000c3'
\set L1 '00000000-0000-0000-0000-00000000aa01'
update public.platform_switches set enabled = true where key in ('listings', 'introductions', 'verification');
insert into public.listings (id, operator_id, status, title, summary, town, region, strategy, property_type, purchase_price, finished_value, operator_contribution)
values (:'L1', :'OLIVIA', 'draft', 'Seven-bed in Sneinton', 'Words', 'Nottingham', 'East Midlands', 'HMO', 'Terraced house', 200000, 300000, 50000);
select tests.approve(:'OLIVIA', 'operator');

set local role authenticated;
select pg_temp.act('c3', 'aal1');
select tests.throws('select public.add_operator_picture(''portrait'', null, ''Olivia at work'', 1000)', 'two-step sign-in first', '42501');
select pg_temp.act('a1');
select tests.throws('select public.add_operator_picture(''portrait'', null, ''Alice'', 1000)', 'operators only', '42501');
select tests.throws('select public.add_operator_picture(''listing'', ''00000000-0000-0000-0000-00000000aa01'', ''Front'', 1000)', 'not on somebody else''s listing', '42501');
select pg_temp.act('c3');
select tests.throws('select public.add_operator_picture(''portrait'', null, ''Safe returns of 12%'', 1000)', 'no promises in a caption', '22023');
select tests.throws('select public.add_operator_picture(''listing'', null, ''Front'', 1000)', 'a listing photo needs a listing', '22023');
select set_config('t.p', picture_id::text, true), set_config('t.path', storage_path, true) from public.add_operator_picture('portrait', null, 'Olivia on site', 1000);
select set_config('t.l', picture_id::text, true) from public.add_operator_picture('listing', :'L1', 'The front', 1000);
select tests.ok(public.open_showcase_picture(current_setting('t.p')::uuid) is null, 'not shown until the file is checked');
select tests.throws('select public.operator_picture_checked(current_setting(''t.p'')::uuid, 1)', 'which only the server may say', '42501');
select tests.throws('update public.operator_pictures set ready_at = now()', 'nor by hand', '42501');
reset role;
select tests.ok(public.operator_picture_checked(current_setting('t.p')::uuid, 900) and public.operator_picture_checked(current_setting('t.l')::uuid, 900), 'checked');
set local role authenticated;
select tests.throws('select public.add_operator_picture(''portrait'', null, ''Another'', 1000)', 'one portrait at a time', '22023');
select public.set_operator_address('Olivia-Homes');
select tests.throws('select public.set_operator_address(''olivia--homes'')', 'plain letters, numbers and single dashes', '22023');
select tests.throws('select public.set_operator_address(''guaranteed-returns'')', 'no promises in an address', '22023');
select tests.throws('select public.set_operator_address(''00000000-0000-0000-0000-0000000000a1'')', 'nor something that looks like an id', '22023');
select tests.ok(public.operator_at('olivia-homes') = :'OLIVIA', 'her own address');

-- An investor who is not approved learns nothing.
select pg_temp.act('a1', 'aal1');
select tests.ok(public.open_showcase_picture(current_setting('t.p')::uuid) is null, 'no portrait before approval');
select tests.ok(not exists (select 1 from public.operator_pictures_for(array[:'OLIVIA'::uuid], array[:'L1'::uuid])), 'nor a list');
select tests.ok(public.operator_at('olivia-homes') is null and public.operator_at('nobody-here') is null, 'an address looks the same as one nobody has');
select tests.ok(not exists (select 1 from public.operator_pictures) and not exists (select 1 from public.operator_addresses), 'nor the tables');
select tests.throws('select public.report_operator(''00000000-0000-0000-0000-0000000000c3'', ''testing if real'')', 'nor by reporting', 'P0002');
reset role;
select tests.approve(:'ALICE', 'investor');
set local role authenticated;
select pg_temp.act('a1', 'aal1');
select tests.ok(public.open_showcase_picture(current_setting('t.p')::uuid) = current_setting('t.path'), 'approved: the portrait opens');
select tests.ok(public.operator_at('OLIVIA-homes') = :'OLIVIA', 'and the address works');
select tests.ok(public.open_showcase_picture(current_setting('t.l')::uuid) is null, 'a photo on a draft listing does not');
reset role;
set local role anon;
select tests.throws('select public.operator_at(''olivia-homes'')', 'a visitor cannot even ask', '42501');
reset role;

-- Staff see listing photos only once the listing is sent, and it is logged.
set local role authenticated;
select pg_temp.act('d4');
select tests.ok(public.open_showcase_picture(current_setting('t.l')::uuid) is null, 'staff do not open drafts');
reset role;
update public.listings set status = 'published' where id = :'L1';
set local role authenticated;
select tests.ok(public.open_showcase_picture(current_setting('t.l')::uuid) is not null, 'staff open a sent one');
reset role;
select tests.ok((select count(*) = 1 from public.audit_log where action = 'operator_picture.opened_by_staff'), 'and it is logged');
set local role authenticated;
select pg_temp.act('a1', 'aal1');
select tests.ok(public.open_showcase_picture(current_setting('t.l')::uuid) is not null, 'published: the investor sees it');
select pg_temp.act('c3');
select tests.throws('select public.add_operator_picture(''listing'', ''00000000-0000-0000-0000-00000000aa01'', ''Swapped in'', 1000)', 'nothing is swapped after staff have looked', '22023');
select tests.throws('select public.remove_operator_picture(current_setting(''t.l'')::uuid)', 'nor taken away', '22023');

-- A new address; the old one still leads to her and to nobody else.
select public.set_operator_address('olivia-builds');
select tests.ok(public.operator_at('olivia-homes') = :'OLIVIA' and (select address from public.operator_addresses where current) = 'olivia-builds', 'both work');
select tests.ok(public.export_my_data()::text like '%olivia-builds%' and public.export_my_data()::text like '%Olivia on site%', 'the copy has both');

-- A report takes the pictures and the introduction, never the record.
select pg_temp.act('a1', 'aal1');
select public.report_operator(:'OLIVIA', 'That is not Olivia');
select pg_temp.act('d4');
select public.decide_report((select id from public.content_reports where target_type = 'operator'), 'removed', 'The portrait shows somebody else');
reset role;
select tests.ok(not exists (select 1 from public.operator_pictures where kind = 'portrait') and exists (select 1 from public.operator_pictures where kind = 'listing'), 'the portrait went, the listing photo stayed');
select tests.ok(exists (select 1 from public.files_to_delete where storage_path = current_setting('t.path') and store = 'project-photos'), 'its file is queued');
select tests.ok((select bio is null from public.profiles where id = :'OLIVIA') and exists (select 1 from public.notifications where user_id = :'OLIVIA' and kind = 'profile_wording_removed'), 'the introduction too, and she is told');

-- Closing the account clears both.
insert into public.closed_accounts (user_id) values (:'OLIVIA');
select tests.ok(not exists (select 1 from public.operator_pictures) and not exists (select 1 from public.operator_addresses), 'nothing left');
select tests.ok((select count(*) = 2 from public.files_to_delete where storage_path like 'showcase/%'), 'and every file queued');
