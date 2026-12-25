-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- Matches, filters, saved things and alerts: one rule, private to the investor, and only for approved members.
create function pg_temp.act(who text, aal text default 'aal2') returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000' || who, true),
         set_config('request.jwt.claims', '{"aal":"' || aal || '"}', true) $$;
grant execute on function pg_temp.act(text, text) to public;
create function pg_temp.titles(f jsonb default '{}', sort text default 'newest') returns text language sql as $$
  select coalesce(string_agg(split_part(s.title, ' ', 1), ',' order by n), '') from public.search_listings(f, sort) with ordinality s(id, operator_id, operator_name, company_name, title, a, b, c, d, e, g, h, i, j, k, l, m, o, p, q, r, t, u, v, w, fit, met, unmet, x, y, total, n) $$;
grant execute on function pg_temp.titles(jsonb, text) to public;
\set ALICE '00000000-0000-0000-0000-0000000000a1'
\set BEN '00000000-0000-0000-0000-0000000000b2'
\set OLIVIA '00000000-0000-0000-0000-0000000000c3'

update public.platform_switches set enabled = true where key in ('listings', 'introductions', 'verification');
insert into public.listings (id, operator_id, status, title, summary, town, region, strategy, property_type, purchase_price, finished_value, operator_contribution, smallest_loan, duration_months)
select ('00000000-0000-0000-0000-00000000aa0' || n)::uuid, :'OLIVIA', 'in_review', t, 'Words', town, region, strategy, 'Terraced house', 200000, value, 50000, smallest, months
  from (values (1, 'Leeds terrace', 'Leeds', 'Yorkshire and the Humber', 'HMO', 300000, 10000, 12), (2, 'Derby flats', 'Derby', 'East Midlands', 'BRRR', 300000, 10000, 12),
               (3, 'London conversion', 'London', 'London', 'HMO', 300000, 10000, 12), (4, 'Glasgow tenement', 'Glasgow', 'Scotland', 'HMO', 180000, 10000, 12)) v(n, t, town, region, strategy, value, smallest, months);
-- Alice: must be in the North or Midlands, would prefer an HMO, lends up to £20,000.
insert into public.investor_preferences (user_id, findable, regions, strategies, amount_max, strength)
values (:'ALICE', true, '{North East,North West,Yorkshire and the Humber,East Midlands,West Midlands}', '{HMO}', 20000, '{"regions":"must","strategies":"prefer","amount":"must","months":"flexible"}');
insert into public.investor_preferences (user_id) values (:'BEN');

set local role authenticated;
-- Not approved: nothing to see, save or follow, by any route.
select pg_temp.act('a1', 'aal1');
select tests.ok(pg_temp.titles() = '' and (select count(*) from public.search_operators()) = 0, 'nothing before approval');
select tests.throws('select public.save_item(''project'', ''00000000-0000-0000-0000-00000000aa01'')', 'cannot save what they may not see', 'P0002');
select tests.throws('select public.save_item(''operator'', ''00000000-0000-0000-0000-0000000000c3'')', 'nor an operator', 'P0002');
select tests.throws('select public.save_item(''operator'', ''00000000-0000-0000-0000-00000000ffff'')', 'the same answer for something that never existed', 'P0002');
reset role;
select tests.approve(:'OLIVIA', 'operator');
select tests.approve(:'ALICE', 'investor');
set local role authenticated;

-- Follows the operator before anything is published, and saves a search.
select public.save_item('operator', :'OLIVIA', 'Met at a show');
select public.save_search('London', '{"regions":["London"]}', true);
select tests.throws('select public.save_search(''Bad'', ''{"operator":"x"}'', true)', 'unknown filters refused', '22023');
select tests.throws('select public.save_search(''Bad'', ''{"months_max":"12; drop"}'', true)', 'words are not numbers', '22023');
select tests.throws('select public.search_listings(''{"regions":"London"}'')', 'the page has the same rule', '22023');
delete from public.saved_items; -- so that the match and the search are what is heard about below
reset role;
select set_config('request.jwt.claim.sub', '', true);
update public.listings set status = 'published', published_at = now() - make_interval(mins => right(id::text, 1)::integer);
select tests.ok((select array_agg(kind || ':' || count order by kind) from (select kind, count(*) from public.notifications where user_id = :'ALICE' and kind like 'new\_%' group by kind) x) = '{new_in_search:1,new_match:2}', 'told once about each: two matches, one from the saved search');
select tests.ok(not exists (select 1 from public.notifications where user_id = :'BEN' and kind like 'new\_%'), 'an investor who is not approved hears nothing');

set local role authenticated;
select pg_temp.act('a1', 'aal1');
select tests.ok(pg_temp.titles() = 'Leeds,Derby,London,Glasgow', 'newest first');
select tests.ok(pg_temp.titles('{"matching":true}') = 'Leeds,Derby', 'London and Glasgow never match the North or Midlands');
select tests.ok((select string_agg(fit, ',' order by title desc) from public.search_listings('{"matching":true}')) = 'exact,partial', 'exact and partial are told apart');
select tests.ok((select unmet = '{strategies}' and met = '{regions,amount}' from public.search_listings('{"q":"derby"}')), 'what fits and what does not, never the length they said was flexible');
select tests.ok((select fit = 'missed' and unmet = '{regions}' from public.search_listings('{"regions":["London"]}')), 'a missed must-have is called that');
select tests.ok(pg_temp.titles('{}', 'match') = 'Leeds,Derby,London,Glasgow' and pg_temp.titles('{"strategies":["HMO"],"borrowing_max":60}') = 'Leeds,London', 'filters add up');
select tests.ok(pg_temp.titles('{"q":"olivia"}') <> '' and pg_temp.titles('{"q":"%"}') = '', 'search is plain words');
select tests.ok((select total = 4 from public.search_listings() limit 1) and (select count(*) from public.search_listings('{}', 'newest', 2)) = 0, 'counted and paged');
select tests.ok((select open_projects = 4 and past_projects = 0 and strategies = '{BRRR,HMO}' from public.search_operators(null, '{Scotland}')), 'operators are found by where they work');
select tests.ok((select count(*) from public.search_operators(null, '{Wales}')) = 0, 'and not by where they do not');

-- Shortlist, note, history.
select set_config('t.s', public.save_item('project', '00000000-0000-0000-0000-00000000aa01', 'Ask about the roof')::text, true), set_config('t.l', public.create_shortlist('For spring')::text, true);
insert into public.shortlist_items (shortlist_id, saved_id) values (current_setting('t.l')::uuid, current_setting('t.s')::uuid);
select public.save_item('project', '00000000-0000-0000-0000-00000000aa01');
select tests.ok((select note = 'Ask about the roof' from public.saved_items), 'saving again keeps the note');
select tests.ok(pg_temp.titles('{"saved":true}') = 'Leeds', 'saved only');
select public.note_view('00000000-0000-0000-0000-00000000aa02');
select tests.ok((select count(*) from public.recent_views) = 1, 'history');
select tests.throws('insert into public.saved_items (listing_id) values (''00000000-0000-0000-0000-00000000aa02'')', 'only through the function', '42501');
select tests.ok((public.export_my_data() -> 'saved_projects_and_operators' -> 0 ->> 'name') = 'Leeds terrace' and jsonb_array_length(public.export_my_data() -> 'saved_searches') = 1, 'in their copy');

-- Nobody else can read any of it: the operator, another investor, staff.
select pg_temp.act('c3');
select tests.ok((select count(*) from public.saved_items) + (select count(*) from public.shortlists) + (select count(*) from public.shortlist_items) + (select count(*) from public.saved_searches) + (select count(*) from public.recent_views) = 0, 'not the operator');
select tests.ok(not (select to_jsonb(i) ?| '{amount_min,amount_max,strength,borrowing_max}' from public.findable_investors() i), 'an operator is never told amounts or limits');
select pg_temp.act('b2');
select tests.throws(format('insert into public.shortlist_items (shortlist_id, saved_id) values (%L, %L)', current_setting('t.l'), current_setting('t.s')), 'not another investor''s shortlist', '42501');
select pg_temp.act('d4');
select tests.ok((select count(*) from public.saved_items) + (select count(*) from public.recent_views) = 0, 'not staff');
select tests.throws('select public.may_discover(auth.uid(), auth.uid())', 'questions about other people stay inside', '42501');

-- Someone who only ever said what they would prefer is not told about a project with none of it.
reset role;
update public.investor_preferences set regions = '{Wales}', strategies = '{}', amount_max = null, strength = '{"regions":"prefer"}' where user_id = :'ALICE';
set local role authenticated;
select pg_temp.act('a1', 'aal1');
select tests.ok(pg_temp.titles('{"matching":true}') = '' and (select bool_and(fit = 'missed') from public.search_listings()), 'nothing in common is not a match');
select tests.throws('select id from public.notifications', 'alert numbers would show how many others were told', '42501');
reset role;
update public.recent_views set viewed_at = now() - interval '91 days';
select public.drop_unconfirmed();
select tests.ok(not exists (select 1 from public.recent_views), 'history is dropped after 90 days');

-- Taken down, changed and published again: an update, not something new.
reset role;
delete from public.notifications;
update public.listings set status = 'draft', published_at = null where id = '00000000-0000-0000-0000-00000000aa01';
set local role authenticated;
select pg_temp.act('a1', 'aal1');
select tests.ok(pg_temp.titles('{"saved":true}') = '' and (select count(*) from public.saved_items) = 1 and public.export_my_data() -> 'saved_projects_and_operators' -> 0 -> 'name' = 'null', 'saved, but no longer named');
reset role;
update public.listings set status = 'published', published_at = now() where id = '00000000-0000-0000-0000-00000000aa01';
select tests.ok((select array_agg(kind) from public.notifications) = '{new_details_saved}' and (select first_published_at < published_at from public.listings where id = '00000000-0000-0000-0000-00000000aa01'), 'only whoever saved it');

-- Approval ends: everything goes quiet at once, and the notes are still theirs.
update public.member_applications set state = 'restricted' where user_id = :'ALICE';
delete from public.notifications;
insert into public.listings (operator_id, status, title, region, purchase_price, finished_value) values (:'OLIVIA', 'in_review', 'Hull house', 'Yorkshire and the Humber', 100000, 200000);
update public.listings set status = 'published', published_at = now() where title = 'Hull house';
select tests.ok(not exists (select 1 from public.notifications), 'no alerts');
set local role authenticated;
select pg_temp.act('a1', 'aal1');
select tests.ok(pg_temp.titles() = '' and (select count(*) from public.search_operators()) = 0 and (select count(*) from public.saved_items) = 1, 'no projects or operators');
reset role;
select public.close_account(:'ALICE');
select tests.ok(not exists (select 1 from public.saved_items) and not exists (select 1 from public.shortlists) and not exists (select 1 from public.saved_searches) and not exists (select 1 from public.recent_views), 'gone on closing');
