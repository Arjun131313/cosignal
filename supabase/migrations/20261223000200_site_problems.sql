-- =============================================================================
-- Failures staff can see
--
-- When a page or action breaks on the server, one line is counted here: which
-- kind of page, the reference the visitor was shown, how often and when. Never
-- who it happened to, the full address, or the text of the error, because any
-- of those can hold personal data. The details stay in the hosting log.
--
-- Also when each automatic job last worked, so a job that silently stopped
-- running can be noticed.
--
-- Only the server writes here (service role). Staff read it on /admin/problems.
-- =============================================================================

create table public.site_problems (
  day       date not null default (now() at time zone 'Europe/London')::date,
  route     text not null check (char_length(route) between 1 and 200),
  reference text not null check (char_length(reference) between 1 and 40),
  kind      text not null check (kind in ('page', 'action', 'link', 'job')),
  times     integer not null default 1,
  first_at  timestamptz not null default now(),
  last_at   timestamptz not null default now(),
  primary key (day, route, reference)
);
comment on table public.site_problems is
  'Counts of server failures by page and reference. No member, address or error text. Rows older than 90 days go when a new one is recorded.';

create table public.job_runs (
  job            text primary key check (char_length(job) between 1 and 60),
  last_worked_at timestamptz,
  last_failed_at timestamptz
);
comment on table public.job_runs is 'When each automatic job last worked and last failed.';

alter table public.site_problems enable row level security;
alter table public.job_runs enable row level security;
revoke all on public.site_problems, public.job_runs from public, anon, authenticated;
grant select on public.site_problems, public.job_runs to authenticated;
create policy "staff read site problems" on public.site_problems for select to authenticated using (public.is_staff_aal2());
create policy "staff read job runs" on public.job_runs for select to authenticated using (public.is_staff_aal2());

create or replace function public.record_site_problem(p_route text, p_reference text, p_kind text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := (now() at time zone 'Europe/London')::date;
begin
  delete from public.site_problems where day < today - 90;
  -- A flood of different failures must not fill the table: repeats still count, new lines stop at 500 a day.
  update public.site_problems set times = times + 1, last_at = now()
   where day = today and route = left(p_route, 200) and reference = left(p_reference, 40);
  if found or (select count(*) from public.site_problems where day = today) >= 500 then return; end if;
  insert into public.site_problems (day, route, reference, kind) values (today, left(p_route, 200), left(p_reference, 40), p_kind)
  on conflict (day, route, reference) do update set times = public.site_problems.times + 1, last_at = now();
end;
$$;

create or replace function public.record_job_run(p_job text, p_worked boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.job_runs (job, last_worked_at, last_failed_at)
  values (p_job, case when p_worked then now() end, case when not p_worked then now() end)
  on conflict (job) do update set
    last_worked_at = coalesce(excluded.last_worked_at, public.job_runs.last_worked_at),
    last_failed_at = coalesce(excluded.last_failed_at, public.job_runs.last_failed_at);
  if not p_worked then perform public.record_site_problem(p_job, 'see the hosting log', 'job'); end if;
end;
$$;

revoke all on function public.record_site_problem(text, text, text), public.record_job_run(text, boolean) from public, anon, authenticated;
grant execute on function public.record_site_problem(text, text, text), public.record_job_run(text, boolean) to service_role;
