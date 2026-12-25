-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- When an investor's money is free is theirs alone.
create function pg_temp.act(who text, aal text default 'aal2') returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000' || who, true),
         set_config('request.jwt.claims', '{"aal":"' || aal || '"}', true) $$;
grant execute on function pg_temp.act(text, text) to public;
set local role authenticated;
select pg_temp.act('a1', 'aal1');
insert into public.investor_preferences (findable, regions, funds_from) values (true, '{London}', '2027-03-01');
select tests.ok((select funds_from = '2027-03-01' from public.investor_preferences), 'the investor reads it back');
select tests.ok(public.export_my_data()::text like '%"funds_from": "2027-03-01"%', 'and takes it with them');
select tests.throws('update public.investor_preferences set funds_from = ''1999-01-01''', 'a mistyped year is refused', '23514');
select pg_temp.act('c3');
select tests.ok(not exists (select 1 from public.investor_preferences), 'an operator cannot');
select tests.ok(not exists (select 1 from public.findable_investors() f where to_jsonb(f)::text like '%2027-03-01%'), 'not even by finding investors');
select pg_temp.act('d4');
select tests.ok(not exists (select 1 from public.investor_preferences), 'nor can staff');
