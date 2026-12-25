-- =============================================================================
-- Looking after a loan record
--
--   1. A repayment cannot be confirmed before both sides have confirmed the
--      money was transferred. The exception, for a loan repaid before it was
--      written down here: a side that has first described its evidence may
--      confirm. Until both have also confirmed the transfer, that repayment is
--      an exception: not "on time", not confirmed by both on a track record,
--      and no reviews. Loans that ended before the operator joined
--      belong in past loans (20261223000110), which are kept apart.
--   2. Two more answers to a step the other side confirmed: "I have seen
--      this" and "I need more evidence". Neither is a key: a step is still
--      complete only when both confirm.
--   3. A reason beside a change to the terms.
--   4. Alerts 90, 60, 30, 14 and 7 days before a due date, and once it passes.
--   5. An investor's private labels for a loan (project, area, strategy), so
--      they can see how much sits in one place. Nobody else can read them.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 2. The two answers
-- -----------------------------------------------------------------------------
alter table public.milestone_events drop constraint milestone_events_kind_check;
alter table public.milestone_events add constraint milestone_events_kind_check
  check (kind in ('confirm', 'dispute', 'delay', 'evidence', 'cancel', 'seen', 'more_evidence'));

-- -----------------------------------------------------------------------------
-- 3. Why the terms changed
-- -----------------------------------------------------------------------------
alter table public.deal_terms add column reason text check (reason is null or char_length(btrim(reason)) between 1 and 500);
comment on column public.deal_terms.reason is 'Why this side changed its record of the terms, in its own words. Both sides see it.';

drop function public.record_deal_terms(uuid, integer, numeric, integer, date);
create function public.record_deal_terms(p_deal_id uuid, p_amount_pounds integer, p_rate_pct numeric, p_term_months integer, p_start_on date, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select public.member_uid());
  my_side text := public.deal_side(p_deal_id);
  why text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if not public.strong_session() or my_side is null then raise exception 'not a party to this loan record' using errcode = '42501'; end if;
  if (select status from public.deals where id = p_deal_id) <> 'active' then
    raise exception 'this loan record is not active' using errcode = '42501';
  end if;
  if char_length(why) > 500 then raise exception 'keep the reason to 500 characters' using errcode = '22023'; end if;
  perform public.check_terms(p_amount_pounds, p_rate_pct, p_term_months, p_start_on);
  insert into public.deal_terms (deal_id, party, recorded_by, amount_pounds, rate_pct, term_months, start_on, reason)
  values (p_deal_id, my_side, me, p_amount_pounds, p_rate_pct, p_term_months, p_start_on, why);
  perform public.write_audit('deal.terms_recorded', 'deal:' || p_deal_id, 'side=' || my_side);
end;
$$;
revoke all on function public.record_deal_terms(uuid, integer, numeric, integer, date, text) from public, anon, authenticated, service_role;
grant execute on function public.record_deal_terms(uuid, integer, numeric, integer, date, text) to authenticated;

-- -----------------------------------------------------------------------------
-- 4. Alerts before a due date
-- -----------------------------------------------------------------------------
create table public.repayment_reminders (
  deal_id uuid not null references public.deals (id) on delete cascade,
  due_on  date not null,
  days    smallint not null check (days in (90, 60, 30, 14, 7, -1)),
  sent_at timestamptz not null default now(),
  primary key (deal_id, due_on, days)
);
comment on table public.repayment_reminders is
  'Which alerts have gone out for a loan and a due date, so none goes twice. -1 is "the date has passed". A later agreed date starts again.';
alter table public.repayment_reminders enable row level security;
revoke all on table public.repayment_reminders from public, anon, authenticated, service_role;

-- Alert names may hold a number of days.
alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind ~ '^[a-z0-9_]{3,40}$');

-- Run once a night by the server. Nothing goes out for a loan both sides have
-- confirmed as repaid. A record the operator has not joined reminds the
-- investor alone, from their own terms.
create function public.remind_repayments()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := (now() at time zone 'Europe/London')::date;
  l record;
  step smallint;
  sent integer := 0;
begin
  for l in
    select d.id, d.operator_id, d.investor_id, x.due_on
      from public.deals d
      cross join lateral (select case d.status
        when 'active' then public.current_due_on(d.id)
        else (select (t.start_on + make_interval(months => t.term_months))::date from public.deal_terms t where t.deal_id = d.id and t.party = d.creator_side order by t.id desc limit 1) end as due_on) x
     where (d.status = 'active' or (d.status = 'invited' and d.creator_side = 'investor'))
       and x.due_on <= today + 90 and x.due_on >= today - 30
       and not public.deal_repaid(d.id)
  loop
    -- The closest one only: a loan recorded late gets one alert, not five.
    select min(n) into step from unnest(array[90, 60, 30, 14, 7]::smallint[]) n where l.due_on - today <= n;
    if l.due_on < today then step := -1; end if;
    insert into public.repayment_reminders (deal_id, due_on, days) values (l.id, l.due_on, step) on conflict do nothing;
    if not found then continue; end if;
    delete from public.notifications n where n.target_id = l.id and n.read_at is null and (n.kind like 'repayment\_due\_%');
    perform public.notify_member(who, case when step = -1 then 'repayment_overdue' else 'repayment_due_' || step end, l.id)
       from unnest(array[l.operator_id, l.investor_id]) who where who is not null;
    sent := sent + 1;
  end loop;
  return sent;
end;
$$;
revoke all on function public.remind_repayments() from public, anon, authenticated;
grant execute on function public.remind_repayments() to service_role;

-- -----------------------------------------------------------------------------
-- 5. An investor's private labels
-- -----------------------------------------------------------------------------
create table public.lender_loan_labels (
  deal_id   uuid primary key references public.deals (id) on delete cascade,
  lender_id uuid not null references public.profiles (id) on delete cascade,
  project   text check (char_length(btrim(project)) between 2 and 120),
  region    text check (region in ('London', 'South East', 'South West', 'East of England', 'East Midlands', 'West Midlands', 'North West', 'North East', 'Yorkshire and the Humber', 'Wales', 'Scotland')),
  strategy  text check (strategy in ('HMO', 'BRRR', 'Refurbishment', 'Commercial conversion', 'New build', 'Buy-to-let'))
);
create index lender_loan_labels_lender_idx on public.lender_loan_labels (lender_id);
comment on table public.lender_loan_labels is 'Private to the investor: which project, area and strategy a loan is for, for their own totals. Not evidence and not shown to anyone else.';
alter table public.lender_loan_labels enable row level security;
revoke all on table public.lender_loan_labels from public, anon, authenticated, service_role;

create function public.label_my_loan(p_deal_id uuid, p_project text, p_region text, p_strategy text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_project text := nullif(btrim(coalesce(p_project, '')), '');
  v_strategy text := nullif(btrim(coalesce(p_strategy, '')), '');
begin
  if not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  perform public.my_lent_loan(p_deal_id);
  if char_length(v_project) not between 2 and 120 then raise exception 'enter a project name of 2 to 120 characters' using errcode = '22023'; end if;
  -- The same lists a listing uses.
  if p_region is not null and p_region not in ('London', 'South East', 'South West', 'East of England', 'East Midlands', 'West Midlands', 'North West', 'North East', 'Yorkshire and the Humber', 'Wales', 'Scotland') then
    raise exception 'choose an area from the list' using errcode = '22023';
  end if;
  if v_strategy is not null and v_strategy not in ('HMO', 'BRRR', 'Refurbishment', 'Commercial conversion', 'New build', 'Buy-to-let') then raise exception 'choose a strategy from the list' using errcode = '22023'; end if;
  if v_project is null and p_region is null and v_strategy is null then
    delete from public.lender_loan_labels x where x.deal_id = p_deal_id and x.lender_id = auth.uid();
    return;
  end if;
  insert into public.lender_loan_labels as x (deal_id, lender_id, project, region, strategy) values (p_deal_id, auth.uid(), v_project, p_region, v_strategy)
  on conflict (deal_id) do update set project = excluded.project, region = excluded.region, strategy = excluded.strategy;
end;
$$;

-- Gone with a record that was withdrawn before anybody joined.
create function public.forget_loan_label()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.lender_loan_labels x where x.deal_id = new.id;
  return null;
end;
$$;
revoke all on function public.forget_loan_label() from public, anon, authenticated, service_role;
create trigger deals_forget_loan_label after update of status on public.deals
  for each row when (new.status = 'withdrawn') execute function public.forget_loan_label();

-- What a project page said when the introduction began. An operator can take a
-- listing down and rewrite it as something else: an introduction must never
-- turn into a different project, or show the other side a private draft.
alter table public.introductions add column project_title text, add column project_region text, add column project_strategy text;
update public.introductions i set project_title = l.title, project_region = l.region, project_strategy = l.strategy from public.listings l where l.id = i.listing_id;
create function public.keep_introduction_project()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    select l.title, l.region, l.strategy into new.project_title, new.project_region, new.project_strategy from public.listings l where l.id = new.listing_id;
  else
    new.project_title := old.project_title;
    new.project_region := old.project_region;
    new.project_strategy := old.project_strategy;
  end if;
  return new;
end;
$$;
revoke all on function public.keep_introduction_project() from public, anon, authenticated, service_role;
create trigger introductions_keep_project before insert or update on public.introductions for each row execute function public.keep_introduction_project();

-- What the investor wrote, or what the project page said if the loan began with an introduction.
create function public.my_loan_labels()
returns table (deal_id uuid, project text, region text, strategy text, mine boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select d.id, case when x.deal_id is null then i.project_title else x.project end,
         case when x.deal_id is null then i.project_region else x.region end,
         case when x.deal_id is null then i.project_strategy else x.strategy end,
         x.deal_id is not null
    from public.deals d
    left join public.lender_loan_labels x on x.deal_id = d.id and x.lender_id = d.investor_id
    left join public.introductions i on i.id = d.introduction_id and i.investor_id = d.investor_id
   where public.strong_session() and d.investor_id = auth.uid() and d.status in ('invited', 'active')
     and (x.deal_id is not null or i.id is not null);
$$;
revoke all on function public.label_my_loan(uuid, text, text, text), public.my_loan_labels() from public, anon, authenticated, service_role;
grant execute on function public.label_my_loan(uuid, text, text, text), public.my_loan_labels() to authenticated;

-- -----------------------------------------------------------------------------
-- 1. A repayment needs a transfer, and the existing functions that know the rest
-- -----------------------------------------------------------------------------
do $$
declare
  p record;
  src text;
begin
  for p in select * from (values
    ('public.record_milestone_event(uuid, text, text)', '''evidence'', ''cancel'') then
    raise exception ''unknown action''', '''evidence'', ''cancel'', ''seen'', ''more_evidence'') then
    raise exception ''unknown action'''),
    ('public.record_milestone_event(uuid, text, text)', 'p_kind in (''dispute'', ''delay'', ''cancel'', ''evidence'') and note', 'p_kind in (''dispute'', ''delay'', ''cancel'', ''evidence'', ''more_evidence'') and note'),
    ('public.record_milestone_event(uuid, text, text)', '  if p_kind = ''dispute'' and my_pos = ''dispute'' then', '  -- Money steps have an order. The exception: a side that has described its evidence.
  if p_kind = ''confirm'' and m.pos = 9 and not public.funds_confirmed(m.deal_id)
     and not exists (select 1 from public.milestone_events e where e.milestone_id = m.id and e.party = my_side and e.kind = ''evidence'') then
    raise exception ''you both need to confirm the money was transferred first, or describe the evidence you hold for the repayment'' using errcode = ''22023'';
  end if;
  -- An answer to the other side''s confirmation, not a key of its own.
  if p_kind in (''seen'', ''more_evidence'') then
    if my_pos is not null or public.milestone_party_position(m.id, case my_side when ''operator'' then ''investor'' else ''operator'' end) is distinct from ''confirm'' then
      raise exception ''there is nothing from the other side waiting for that answer'' using errcode = ''22023'';
    end if;
    if exists (select 1 from public.milestone_events e where e.milestone_id = m.id and e.party = my_side and e.kind = p_kind
                  and not exists (select 1 from public.milestone_events o where o.milestone_id = m.id and o.party <> my_side and o.id > e.id)) then
      raise exception ''you have already said that, and they have not answered yet'' using errcode = ''22023'';
    end if;
  end if;
  if p_kind = ''dispute'' and my_pos = ''dispute'' then'),
    ('public.track_record_loans(uuid)', 'l.terms_match and l.clear),', 'l.terms_match and l.clear and public.funds_confirmed(l.id)),'),
    ('public.my_repayments()', 'and public.integrity_status(d.id) = ''clear'' -- as on', 'and public.integrity_status(d.id) = ''clear'' and public.funds_confirmed(d.id) -- as on'),
    ('public.write_deal_review(uuid, integer, text, jsonb)', '  if p_rating is null or', '  if not public.funds_confirmed(p_deal_id) then raise exception ''reviews need both of you to confirm the money was transferred'' using errcode = ''22023''; end if;
  if p_rating is null or'),
    ('public.can_review_deal(uuid)', 'public.deal_repaid(p_deal_id)', 'public.deal_repaid(p_deal_id) and public.funds_confirmed(p_deal_id)'),
    ('public.my_introductions()', 'then ''A development'' else l.title end', 'then ''A development'' else i.project_title end'),
    ('public.export_my_data()', '''development'', case when s.shown or s.side = ''operator'' then l.title end', '''development'', case when s.shown or s.side = ''operator'' then i.project_title end'),
    ('public.monthly_facts(uuid, date)', '''repaid'', public.deal_repaid(p_deal_id),', '''repaid'', public.deal_repaid(p_deal_id), ''transfer_confirmed'', public.funds_confirmed(p_deal_id),'),
    -- Kept like any other loan with something unusual on its record.
    ('public.loan_has_negative_history(uuid)', 'select not public.deal_repaid(p_deal_id)', 'select not public.deal_repaid(p_deal_id) or not public.funds_confirmed(p_deal_id)'),
    ('public.alert_group(text)', 'p_kind like ''loan\_step\_%'' or', 'p_kind like ''loan\_step\_%'' or p_kind like ''repayment\_due\_%'' or p_kind = ''repayment_overdue'' or'),
    ('public.lending_on_close()', '  delete from public.lender_loan_names where lender_id = new.user_id;', '  delete from public.lender_loan_names where lender_id = new.user_id;
  delete from public.lender_loan_labels where lender_id = new.user_id;'),
    ('public.export_my_data()', '        from public.lender_loan_names n join public.deals d on d.id = n.deal_id where n.lender_id = me),', '        from public.lender_loan_names n join public.deals d on d.id = n.deal_id where n.lender_id = me),
    ''your_loan_labels'', (select coalesce(jsonb_agg(jsonb_build_object(''loan'', d.title, ''project'', x.project, ''area'', x.region, ''strategy'', x.strategy) order by d.title), ''[]'')
        from public.lender_loan_labels x join public.deals d on d.id = x.deal_id where x.lender_id = me),'),
    ('public.export_my_data()', '''start_date'', t.start_on, ''recorded_at'', t.created_at)', '''start_date'', t.start_on, ''reason_given'', t.reason, ''recorded_at'', t.created_at)')
  ) v(fn, find, put) loop
    src := pg_get_functiondef(p.fn::regprocedure);
    if (length(src) - length(replace(src, p.find, ''))) / length(p.find) <> 1 then raise exception '% has changed near %', p.fn, left(p.find, 60); end if;
    execute replace(src, p.find, p.put);
  end loop;
end $$;

-- One more column: whether both sides confirmed the transfer.
do $$
declare
  src text := pg_get_functiondef('public.my_repayments()'::regprocedure);
  was text := src;
begin
  src := replace(src, 'delay_reported boolean, disputed boolean)', 'delay_reported boolean, disputed boolean, transfer_confirmed boolean)');
  src := replace(src, 'exists (select 1 from ms x where x.deal_id = d.id and x.status = ''disputed'')', 'exists (select 1 from ms x where x.deal_id = d.id and x.status = ''disputed''), public.funds_confirmed(d.id)');
  if length(src) - length(was) <> length(', transfer_confirmed boolean, public.funds_confirmed(d.id)') then raise exception 'my_repayments has changed'; end if;
  drop function public.my_repayments();
  execute src;
  revoke all on function public.my_repayments() from public, anon, authenticated, service_role;
  grant execute on function public.my_repayments() to authenticated;
end $$;
