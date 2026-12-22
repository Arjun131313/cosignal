-- LOCAL TESTING ONLY. Runs inside a transaction that run.sh rolls back.
-- Failures are counted by the server only and read by staff only.
create function pg_temp.act(who text, aal text default 'aal2') returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000' || who, true),
         set_config('request.jwt.claims', '{"aal":"' || aal || '"}', true) $$;
grant execute on function pg_temp.act(text, text) to public;

set local role service_role;
select public.record_site_problem('/app/deals/[id]', '123', 'page') from generate_series(1, 3);
select public.record_job_run('nightly clean-up', true);
select public.record_job_run('nightly clean-up', false);
reset role;
select tests.ok((select times from public.site_problems where route = '/app/deals/[id]') = 3, 'repeats are one line with a count');
select tests.ok((select last_worked_at is not null and last_failed_at is not null from public.job_runs), 'a failure does not wipe when it last worked');
select tests.ok(exists (select 1 from public.site_problems where kind = 'job'), 'a failed job is a problem too');

insert into public.site_problems (day, route, reference, kind) values (current_date - 200, '/old', '1', 'page');
insert into public.site_problems (route, reference, kind) select '/flood', g::text, 'page' from generate_series(1, 500) g;
set local role service_role;
select public.record_site_problem('/one-more', '9', 'page');
select public.record_site_problem('/app/deals/[id]', '123', 'page');
reset role;
select tests.ok(not exists (select 1 from public.site_problems where route in ('/old', '/one-more')), 'old lines go and a flood is capped');
select tests.ok((select times from public.site_problems where route = '/app/deals/[id]') = 4, 'known failures still count during a flood');

set local role authenticated;
select pg_temp.act('c3');
select tests.ok(tests.count_rows('select 1 from public.site_problems') = 0 and tests.count_rows('select 1 from public.job_runs') = 0, 'members see nothing');
select tests.throws('select public.record_site_problem(''/x'', ''1'', ''page'')', 'members cannot write one', '42501');
select tests.throws('select public.record_job_run(''x'', true)', 'or a job run', '42501');
