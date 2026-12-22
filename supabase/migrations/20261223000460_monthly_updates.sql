-- =============================================================================
-- Cosignal: a monthly update for each lender, drafted from the record.
--
--   * From the 1st, each open loan has a draft for the month just ended. It
--     lists what both sides recorded. Nothing in it is typed by the operator.
--   * The operator adds progress, any delay and their own words, and sends. That
--     is an ordinary progress update, so the rules on corrections, reports and
--     history already cover it. What the record said is copied beside it.
--   * The operator cannot leave out a dispute, a delay or an overdue date.
--   * Nothing is emailed: there is no email service. The lender gets the usual
--     alert when they sign in.
-- =============================================================================

create table public.monthly_updates (
  deal_update_id uuid primary key references public.deal_updates (id) on delete cascade,
  deal_id        uuid not null references public.deals (id) deferrable initially deferred, -- goes with its deal_updates row
  month          date not null check (extract(day from month) = 1),
  facts          jsonb not null,
  sending_id     uuid not null, -- the same for updates sent together. Neither side can read it.
  unique (deal_id, month)
);
comment on table public.monthly_updates is
  'What the record said when the operator sent a monthly update. Built by the database, never by the operator. The words are on the deal_updates row.';

create or replace function public.monthly_updates_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and not exists (select 1 from public.deal_updates u where u.id = old.deal_update_id) then return old; end if;
  raise exception 'monthly_updates is append-only' using errcode = '42501';
end;
$$;
create trigger monthly_updates_guard before update or delete on public.monthly_updates
  for each row execute function public.monthly_updates_guard();

-- The month that has just ended, in London.
create or replace function public.update_month()
returns date
language sql
stable
set search_path = ''
as $$
  select (date_trunc('month', now() at time zone 'Europe/London') - interval '1 month')::date;
$$;

-- What the record says about one loan for one month. No notes, messages, rates or names.
create or replace function public.monthly_facts(p_deal_id uuid, p_month date)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with span as (select p_month::timestamp at time zone 'Europe/London' as from_, (p_month + interval '1 month')::timestamp at time zone 'Europe/London' as to_)
  select jsonb_build_object(
    'as_of', (now() at time zone 'Europe/London')::date,
    'due_on', public.current_due_on(p_deal_id),
    'first_due_on', public.agreed_due_on(p_deal_id),
    'repaid', public.deal_repaid(p_deal_id),
    'disputed', (select coalesce(jsonb_agg(m.title order by m.pos), '[]') from public.deal_milestones m where m.deal_id = p_deal_id and public.milestone_status(m.id) = 'disputed'),
    'delayed', (select coalesce(jsonb_agg(m.title order by m.pos), '[]') from public.deal_milestones m where m.deal_id = p_deal_id and public.milestone_status(m.id) = 'delayed'),
    -- So that a later "on time" never stands alone.
    'worst_delay', (select coalesce(max(u.delay_months), 0) from public.deal_updates u where u.deal_id = p_deal_id and u.corrects is null),
    'repaid_on', case when public.deal_repaid(p_deal_id) then public.loan_ended_on(p_deal_id) end,
    'steps', (select coalesce(jsonb_agg(jsonb_build_object('title', m.title, 'side', e.party, 'entry', e.kind, 'at', e.created_at) order by e.created_at, e.id), '[]')
                from public.milestone_events e join public.deal_milestones m on m.id = e.milestone_id, span
               where e.deal_id = p_deal_id and e.created_at >= span.from_ and e.created_at < span.to_),
    'updates', (select count(*) from public.deal_updates u, span where u.deal_id = p_deal_id and u.corrects is null and u.created_at >= span.from_ and u.created_at < span.to_),
    'extensions', (select coalesce(jsonb_agg(jsonb_build_object('new_due_on', x.new_due_on, 'asked_at', x.asked_at, 'answer', x.answer) order by x.asked_at), '[]')
                from public.loan_extensions x, span where x.deal_id = p_deal_id
                 and ((x.asked_at >= span.from_ and x.asked_at < span.to_) or (x.answered_at >= span.from_ and x.answered_at < span.to_))));
$$;

-- Loans of this operator that a lender should hear about for that month: joined
-- before it ended, and not already repaid before it began.
create or replace function public.monthly_loans(p_operator uuid, p_month date)
returns setof public.deals
language sql
stable
security definer
set search_path = ''
as $$
  select d.* from public.deals d
   where d.operator_id = p_operator and d.status = 'active'
     and (d.accepted_at at time zone 'Europe/London')::date < (p_month + interval '1 month')::date
     and (not public.deal_repaid(d.id) or public.loan_ended_on(d.id) >= p_month);
$$;

create or replace function public.my_monthly_drafts()
returns table (deal_id uuid, title text, month date, facts jsonb, last_percent integer, sent_at timestamptz, sent_percent integer, sent_delay integer, sent_body text, corrections jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  select d.id, d.title, public.update_month(), coalesce(s.facts, public.monthly_facts(d.id, public.update_month())),
         (select u.percent_done from public.deal_updates u where u.deal_id = d.id and u.corrects is null order by u.created_at desc, u.percent_done desc limit 1),
         w.created_at, w.percent_done, w.delay_months, case when w.removed_at is null then w.body end,
         (select coalesce(jsonb_agg(c.body order by c.created_at), '[]') from public.deal_updates c where c.corrects = w.id and c.removed_at is null)
    from public.monthly_loans(auth.uid(), public.update_month()) d
    left join public.monthly_updates s on s.deal_id = d.id and s.month = public.update_month()
    left join public.deal_updates w on w.id = s.deal_update_id
   where public.has_aal2()
   order by d.title, d.id;
$$;

-- All or none, so a mistake in one never leaves half of them sent.
create or replace function public.send_monthly_updates(p_month date, p_items jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  item jsonb;
  target uuid;
  n integer := 0;
  sending uuid := gen_random_uuid();
begin
  if not public.has_aal2() then raise exception 'operators need two-step sign-in for this' using errcode = '42501'; end if;
  if p_month is distinct from public.update_month() then raise exception 'these drafts are for an earlier month. Open the page again' using errcode = '22023'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 100 then
    raise exception 'choose between 1 and 100 loans' using errcode = '22023';
  end if;
  for item in select x from jsonb_array_elements(p_items) x order by x ->> 'deal_id' loop
    target := (item ->> 'deal_id')::uuid;
    if not exists (select 1 from public.monthly_loans(auth.uid(), p_month) d where d.id = target) then
      raise exception 'one of these loans cannot be sent an update for this month' using errcode = '42501';
    end if;
    perform 1 from public.deals d where d.id = target for update;
    if exists (select 1 from public.monthly_updates s where s.deal_id = target and s.month = p_month) then
      raise exception 'one of these updates has already been sent. Open the page again' using errcode = '22023';
    end if;
    -- Read before the update is posted, so that it does not count itself.
    declare facts jsonb := public.monthly_facts(target, p_month);
    begin
      insert into public.monthly_updates (deal_update_id, deal_id, month, facts, sending_id)
      values (public.post_deal_update(target, (item ->> 'percent')::integer, (item ->> 'delay')::integer, item ->> 'body'), target, p_month, facts, sending);
    end;
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- When staff remove the wording of one update, the same words go from the others
-- it was sent with. One alert for each loan, naming only that loan.
create or replace function public.monthly_wording_removed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  other record;
begin
  for other in
    update public.deal_updates u set body = '', removed_at = now()
      from public.monthly_updates x, public.monthly_updates first
     where first.deal_update_id = new.id and x.sending_id = first.sending_id and x.deal_update_id = u.id
       and u.removed_at is null and u.body = old.body
    returning u.deal_id
  loop
    perform public.notify_member(d.operator_id, 'wording_removed', d.id) from public.deals d where d.id = other.deal_id;
  end loop;
  return null;
end;
$$;
create trigger deal_updates_monthly_wording_removed after update of removed_at on public.deal_updates
  for each row when (old.removed_at is null and new.removed_at is not null and new.corrects is null) execute function public.monthly_wording_removed();

-- Run by the nightly job. One alert a month for each operator with something to send.
create or replace function public.remind_monthly_updates()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  o uuid;
  n integer := 0;
begin
  for o in
    select distinct d.operator_id from public.deals d
     where d.status = 'active' and d.operator_id is not null
       and not exists (select 1 from public.notifications x where x.user_id = d.operator_id and x.kind = 'monthly_drafts'
                         and x.created_at >= (public.update_month() + interval '1 month')::timestamp at time zone 'Europe/London')
       and exists (select 1 from public.monthly_loans(d.operator_id, public.update_month()) l
                    where not exists (select 1 from public.monthly_updates s where s.deal_id = l.id and s.month = public.update_month()))
  loop
    perform public.notify_member(o, 'monthly_drafts', null);
    n := n + 1;
  end loop;
  return n;
end;
$$;

do $$
declare def text := pg_get_functiondef('public.export_my_data()'::regprocedure);
begin
  if strpos(def, E'    ''invitation'', (select') = 0 then raise exception 'export_my_data(): place to add monthly updates not found'; end if;
  execute replace(def, E'    ''invitation'', (select', E'    ''monthly_updates'', (select coalesce(jsonb_agg(jsonb_build_object(''loan'', d.title, ''month'', s.month, ''what_the_record_said'', s.facts) order by s.month, d.title), ''[]'')
        from public.monthly_updates s join public.deals d on d.id = s.deal_id where me in (d.operator_id, d.investor_id)),
    ''invitation'', (select');
end;
$$;

alter table public.monthly_updates enable row level security;
create policy monthly_updates_select_sides on public.monthly_updates
  for select to authenticated using ((select public.strong_session()) and public.is_deal_party(deal_id));
revoke all on table public.monthly_updates from public, anon, authenticated, service_role;
grant select (deal_update_id, deal_id, month, facts) on public.monthly_updates to authenticated;

do $$
declare f text;
begin
  foreach f in array array['monthly_updates_guard()', 'monthly_wording_removed()', 'update_month()', 'monthly_facts(uuid, date)', 'monthly_loans(uuid, date)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated, service_role';
  end loop;
  foreach f in array array['my_monthly_drafts()', 'send_monthly_updates(date, jsonb)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
  revoke all on function public.remind_monthly_updates() from public, anon, authenticated;
  grant execute on function public.remind_monthly_updates() to service_role;
end;
$$;
