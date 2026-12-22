-- =============================================================================
-- How a loan will be repaid, and asking for more time.
--
--   1. repayment_plan_events: from 90 days before the due date the operator
--      says how the loan will be repaid (sale, refinance, own funds) and ticks
--      the steps. Self-reported. Nothing is edited: a changed plan or an
--      unticked step is another line, and both sides see every line.
--   2. loan_extensions: the operator asks for a later date with a reason, and
--      the lender accepts or refuses. The original date always stays, and the
--      track record still counts from it. This records what the two sides
--      said. It does not change their loan agreement.
-- =============================================================================

create table public.repayment_plan_events (
  id         bigint generated always as identity primary key,
  deal_id    uuid not null references public.deals (id) on delete cascade,
  kind       text not null check (kind in ('route', 'done', 'undone')),
  value      text not null check (char_length(value) between 2 and 40),
  created_at timestamptz not null default now()
);
create index repayment_plan_events_deal_idx on public.repayment_plan_events (deal_id, id);
comment on table public.repayment_plan_events is
  'How the operator says they will repay, and the steps they ticked. Self-reported, append-only. Steps count from the latest route.';

create table public.loan_extensions (
  id          uuid primary key default gen_random_uuid(),
  deal_id     uuid not null references public.deals (id) on delete cascade,
  was_due_on  date not null,
  new_due_on  date not null,
  reason      text not null check (char_length(reason) <= 1000),
  removed_at  timestamptz,
  asked_at    timestamptz not null default now(),
  answer      text check (answer in ('accepted', 'refused', 'withdrawn')),
  answered_at timestamptz,
  constraint later_than_before check (new_due_on > was_due_on),
  constraint answered_together check ((answer is null) = (answered_at is null))
);
create unique index loan_extensions_one_open on public.loan_extensions (deal_id) where answer is null;
create index loan_extensions_deal_idx on public.loan_extensions (deal_id, asked_at);
comment on table public.loan_extensions is
  'An operator asking a lender for more time, and the lender''s answer. Never deleted or changed once answered. was_due_on is the date agreed before it.';

-- Lines are added, never changed. Only the first answer, and staff taking off the wording, change a request.
create or replace function public.repayment_history_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if current_setting('cosignal.erasing_deal', true) = old.deal_id::text then return old; end if;
  elsif tg_table_name = 'loan_extensions' then
    if (to_jsonb(new) - '{answer,answered_at,reason,removed_at}'::text[]) = (to_jsonb(old) - '{answer,answered_at,reason,removed_at}'::text[])
       and ((to_jsonb(new) -> 'answer') = (to_jsonb(old) -> 'answer') or (to_jsonb(old) ->> 'answer') is null)
       and ((to_jsonb(new) -> 'answered_at') = (to_jsonb(old) -> 'answered_at') or (to_jsonb(old) ->> 'answer') is null)
       and ((to_jsonb(new) ->> 'reason') = (to_jsonb(old) ->> 'reason') or ((to_jsonb(new) ->> 'reason') = '' and (to_jsonb(new) ->> 'removed_at') is not null))
       and ((to_jsonb(new) -> 'removed_at') = (to_jsonb(old) -> 'removed_at') or (to_jsonb(old) ->> 'removed_at') is null) then
      return new;
    end if;
  end if;
  raise exception '% keeps its history', tg_table_name using errcode = '42501';
end;
$$;
create trigger repayment_plan_events_guard before update or delete on public.repayment_plan_events for each row execute function public.repayment_history_guard();
create trigger loan_extensions_guard before update or delete on public.loan_extensions for each row execute function public.repayment_history_guard();

-- -----------------------------------------------------------------------------
-- Dates
-- -----------------------------------------------------------------------------
-- The date the two sides have now agreed: the last accepted extension, or the
-- terms both recorded (agreed_due_on, which the track record counts from).
create or replace function public.current_due_on(p_deal_id uuid)
returns date
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select x.new_due_on from public.loan_extensions x where x.deal_id = p_deal_id and x.answer = 'accepted' order by x.answered_at desc, x.new_due_on desc limit 1),
                  public.agreed_due_on(p_deal_id));
$$;

-- Terms can be corrected, but not to move the date once it has passed or more
-- time has been asked for. A later date is a request the lender answers, so the
-- original date stays and a late repayment cannot be turned into one on time.
create or replace function public.deal_terms_keep_due_date()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare due date := public.agreed_due_on(new.deal_id);
begin
  if (new.start_on + make_interval(months => new.term_months))::date > due
     and (due < current_date or exists (select 1 from public.loan_extensions x where x.deal_id = new.deal_id)) then
    raise exception 'the due date cannot be moved later by correcting the terms now. The operator can ask for more time instead' using errcode = '22023';
  end if;
  return new;
end;
$$;
create trigger deal_terms_keep_due_date before insert on public.deal_terms for each row execute function public.deal_terms_keep_due_date();

-- One unread alert per loan and kind, however many steps are ticked.
create or replace function public.notify_once(p_user uuid, p_kind text, p_target uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.notifications n where n.user_id = p_user and n.kind = p_kind and n.target_id = p_target and n.read_at is null;
  perform public.notify_member(p_user, p_kind, p_target);
end;
$$;

-- The operator's own active loan, locked, or an error.
create or replace function public.my_open_loan(p_deal_id uuid)
returns public.deals
language plpgsql
security definer
set search_path = ''
as $$
declare d public.deals%rowtype;
begin
  select * into d from public.deals where id = p_deal_id and operator_id = auth.uid() and status = 'active' for update;
  if not found then raise exception 'only the operator on an active loan record can do this' using errcode = '42501'; end if;
  if public.deal_repaid(d.id) then raise exception 'you have both confirmed this loan as repaid' using errcode = '22023'; end if;
  return d;
end;
$$;

-- -----------------------------------------------------------------------------
-- 1. The plan
-- -----------------------------------------------------------------------------
create or replace function public.repayment_steps(p_route text)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select case p_route
    when 'sale'      then array['agent_instructed', 'offer_accepted', 'solicitor_instructed', 'contracts_exchanged', 'completion_booked']
    when 'refinance' then array['application_sent', 'valuation_booked', 'valuation_done', 'offer_received', 'solicitor_instructed', 'completion_booked']
    when 'own_funds' then array['date_proposed']
  end;
$$;

create or replace function public.set_repayment_route(p_deal_id uuid, p_route text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.deals%rowtype;
  due date;
begin
  if not public.has_aal2() then raise exception 'operators need two-step sign-in for this' using errcode = '42501'; end if;
  d := public.my_open_loan(p_deal_id);
  if public.repayment_steps(p_route) is null then raise exception 'choose how the loan will be repaid' using errcode = '22023'; end if;
  due := public.current_due_on(d.id);
  if due is null then raise exception 'the two of you have not recorded the same terms yet. Put that right first' using errcode = '22023'; end if;
  if due - current_date > 90 then raise exception 'the repayment plan opens 90 days before the due date' using errcode = '22023'; end if;
  if p_route is not distinct from (select e.value from public.repayment_plan_events e where e.deal_id = d.id and e.kind = 'route' order by e.id desc limit 1) then
    raise exception 'that is already your plan' using errcode = '22023';
  end if;
  if (select count(*) from public.repayment_plan_events e where e.deal_id = d.id) >= 200 then raise exception 'too many changes to this plan' using errcode = '54000'; end if;
  insert into public.repayment_plan_events (deal_id, kind, value) values (d.id, 'route', p_route);
  perform public.notify_once(d.investor_id, 'repayment_plan', d.id);
  perform public.write_audit('repayment_plan.route', 'deal:' || d.id, p_route);
end;
$$;

create or replace function public.tick_repayment_step(p_deal_id uuid, p_step text, p_done boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.deals%rowtype;
  latest record;
  now_done boolean;
begin
  if not public.has_aal2() then raise exception 'operators need two-step sign-in for this' using errcode = '42501'; end if;
  d := public.my_open_loan(p_deal_id);
  select e.id, e.value into latest from public.repayment_plan_events e where e.deal_id = d.id and e.kind = 'route' order by e.id desc limit 1;
  if p_done is null or p_step is null or not coalesce(p_step = any (public.repayment_steps(latest.value)), false) then
    raise exception 'that step is not part of your plan' using errcode = '22023';
  end if;
  select e.kind = 'done' into now_done from public.repayment_plan_events e
   where e.deal_id = d.id and e.id > latest.id and e.value = p_step order by e.id desc limit 1;
  if coalesce(now_done, false) = p_done then return; end if;
  if (select count(*) from public.repayment_plan_events e where e.deal_id = d.id) >= 200 then raise exception 'too many changes to this plan' using errcode = '54000'; end if;
  insert into public.repayment_plan_events (deal_id, kind, value) values (d.id, case when p_done then 'done' else 'undone' end, p_step);
  perform public.notify_once(d.investor_id, 'repayment_plan', d.id);
  perform public.write_audit('repayment_plan.step', 'deal:' || d.id, p_step || '=' || p_done);
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. More time
-- -----------------------------------------------------------------------------
create or replace function public.ask_for_extension(p_deal_id uuid, p_new_due_on date, p_reason text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.deals%rowtype;
  words text := btrim(coalesce(p_reason, ''));
  due date;
  new_id uuid;
begin
  if not public.has_aal2() then raise exception 'operators need two-step sign-in for this' using errcode = '42501'; end if;
  d := public.my_open_loan(p_deal_id);
  if public.is_closed(d.investor_id) then raise exception 'the lender closed their account, so they cannot answer here' using errcode = '22023'; end if;
  due := public.current_due_on(d.id);
  if due is null then raise exception 'the two of you have not recorded the same terms yet. Put that right first' using errcode = '22023'; end if;
  if p_new_due_on is null or p_new_due_on <= due or p_new_due_on <= current_date or p_new_due_on > greatest(due, current_date) + interval '24 months' then
    raise exception 'choose a date after the current due date, still to come, and within 24 months' using errcode = '22023';
  end if;
  if char_length(words) not between 20 and 1000 then raise exception 'give the reason in 20 to 1,000 characters' using errcode = '22023'; end if;
  if exists (select 1 from public.loan_extensions x where x.deal_id = d.id and x.answer is null) then
    raise exception 'the lender has not answered your last request yet' using errcode = '22023';
  end if;
  if (select count(*) from public.loan_extensions x where x.deal_id = d.id and x.asked_at > now() - interval '30 days') >= 5 then
    raise exception 'you can ask five times in 30 days. Talk to the lender first' using errcode = '54000';
  end if;
  insert into public.loan_extensions (deal_id, was_due_on, new_due_on, reason) values (d.id, due, p_new_due_on, words) returning id into new_id;
  perform public.notify_member(d.investor_id, 'extension_asked', d.id);
  perform public.write_audit('extension.asked', 'deal:' || d.id, null);
  return new_id;
end;
$$;

create or replace function public.withdraw_extension(p_extension_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare d public.deals%rowtype;
begin
  if not public.has_aal2() then raise exception 'operators need two-step sign-in for this' using errcode = '42501'; end if;
  select x.* into d from public.deals x join public.loan_extensions e on e.deal_id = x.id where e.id = p_extension_id and x.operator_id = auth.uid();
  update public.loan_extensions e set answer = 'withdrawn', answered_at = now() where e.id = p_extension_id and e.deal_id = d.id and e.answer is null;
  if not found then raise exception 'that request is not open' using errcode = 'P0002'; end if;
  perform public.notify_member(d.investor_id, 'extension_withdrawn', d.id);
  perform public.write_audit('extension.withdrawn', 'deal:' || d.id, null);
end;
$$;

create or replace function public.answer_extension(p_extension_id uuid, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare d public.deals%rowtype;
begin
  if not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  if p_accept is null then raise exception 'accept or refuse' using errcode = '22023'; end if;
  select x.* into d from public.deals x join public.loan_extensions e on e.deal_id = x.id where e.id = p_extension_id and x.investor_id = auth.uid() and x.status = 'active' for update of x;
  if found and public.deal_repaid(d.id) then raise exception 'you have both confirmed this loan as repaid' using errcode = '22023'; end if;
  update public.loan_extensions e set answer = case when p_accept then 'accepted' else 'refused' end, answered_at = now()
   where e.id = p_extension_id and e.deal_id = d.id and e.answer is null;
  if not found then raise exception 'that request is not open' using errcode = 'P0002'; end if;
  perform public.notify_member(d.operator_id, case when p_accept then 'extension_accepted' else 'extension_refused' end, d.id);
  perform public.write_audit('extension.' || case when p_accept then 'accepted' else 'refused' end, 'deal:' || d.id, null);
end;
$$;

-- -----------------------------------------------------------------------------
-- Reporting the wording of a request
-- -----------------------------------------------------------------------------
do $$
declare def text := (select pg_get_constraintdef(oid) from pg_constraint where conname = 'content_reports_target_type_check');
begin
  if strpos(def, '''loan_message''::text') = 0 then raise exception 'content_reports_target_type_check: place to add extension not found'; end if;
  alter table public.content_reports drop constraint content_reports_target_type_check;
  execute 'alter table public.content_reports add constraint content_reports_target_type_check ' || replace(def, '''loan_message''::text', '''loan_message''::text, ''extension''::text');
end;
$$;

create or replace function public.report_extension(p_extension_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  reason text := btrim(coalesce(p_reason, ''));
  words text;
begin
  if not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  if char_length(reason) not between 5 and 1000 then raise exception 'say what is wrong in 5 to 1,000 characters' using errcode = '22023'; end if;
  select x.reason into words from public.loan_extensions x where x.id = p_extension_id and x.removed_at is null and public.deal_side(x.deal_id) = 'investor';
  if words is null then raise exception 'not found' using errcode = 'P0002'; end if;
  insert into public.content_reports (reporter_id, target_type, target_id, reason, quoted) values (auth.uid(), 'extension', p_extension_id::text, reason, words)
  on conflict do nothing;
  perform public.write_audit('report.made', 'extension:' || p_extension_id, null);
end;
$$;

create or replace function public.extension_wording_removed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare d public.deals%rowtype;
begin
  update public.loan_extensions x set reason = '', removed_at = now() where x.id = new.target_id::uuid and x.removed_at is null;
  if found then
    select y.* into d from public.deals y join public.loan_extensions x on x.deal_id = y.id where x.id = new.target_id::uuid;
    perform public.notify_member(d.operator_id, 'wording_removed', d.id);
  end if;
  return null;
end;
$$;
create trigger content_reports_extension after update of status on public.content_reports
  for each row when (new.target_type = 'extension' and new.status = 'removed' and old.status = 'open') execute function public.extension_wording_removed();

-- -----------------------------------------------------------------------------
-- How long records are kept, and a copy of your data
-- -----------------------------------------------------------------------------
-- Asking for more time, like a reported delay, puts a loan with the negative history.
do $$
declare
  def text;
  fn text;
begin
  select p.oid::regprocedure::text into fn from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind = 'f' and p.prosrc like '%u.deal_id = p_deal_id and u.delay_months > 0)%';
  if fn is null then raise exception 'place to add extensions to the negative history not found'; end if;
  def := pg_get_functiondef(fn::regprocedure);
  execute replace(def, 'u.deal_id = p_deal_id and u.delay_months > 0)', E'u.deal_id = p_deal_id and u.delay_months > 0)\n    or exists (select 1 from public.loan_extensions x where x.deal_id = p_deal_id)');

  def := pg_get_functiondef('public.export_my_data()'::regprocedure);
  if strpos(def, E'    ''invitation'', (select') = 0 then raise exception 'export_my_data(): place to add repayment plans not found'; end if;
  execute replace(def, E'    ''invitation'', (select', E'    ''repayment_plans'', (select coalesce(jsonb_agg(jsonb_build_object(''loan'', d.title, ''entry'', e.kind, ''what'', e.value, ''recorded_at'', e.created_at) order by d.created_at, e.id), ''[]'')
        from public.repayment_plan_events e join public.deals d on d.id = e.deal_id where me in (d.operator_id, d.investor_id)),
    ''requests_for_more_time'', (select coalesce(jsonb_agg(jsonb_build_object(''loan'', d.title, ''was_due_on'', x.was_due_on, ''new_due_on'', x.new_due_on, ''reason'', x.reason, ''asked_at'', x.asked_at, ''answer'', x.answer, ''answered_at'', x.answered_at, ''wording_removed_at'', x.removed_at) order by x.asked_at), ''[]'')
        from public.loan_extensions x join public.deals d on d.id = x.deal_id where me in (d.operator_id, d.investor_id)),
    ''invitation'', (select');
end;
$$;

-- =============================================================================
-- Row level security and privileges
-- =============================================================================
alter table public.repayment_plan_events enable row level security;
alter table public.loan_extensions       enable row level security;
create policy repayment_plan_events_select_sides on public.repayment_plan_events
  for select to authenticated using ((select public.strong_session()) and public.is_deal_party(deal_id));
create policy loan_extensions_select_sides on public.loan_extensions
  for select to authenticated using ((select public.strong_session()) and public.is_deal_party(deal_id));
revoke all on table public.repayment_plan_events, public.loan_extensions from public, anon, authenticated, service_role;
grant select on public.repayment_plan_events, public.loan_extensions to authenticated;

do $$
declare f text;
begin
  foreach f in array array['repayment_history_guard()', 'deal_terms_keep_due_date()', 'current_due_on(uuid)', 'notify_once(uuid, text, uuid)', 'my_open_loan(uuid)', 'repayment_steps(text)', 'extension_wording_removed()'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated, service_role', f);
  end loop;
  foreach f in array array['set_repayment_route(uuid, text)', 'tick_repayment_step(uuid, text, boolean)', 'ask_for_extension(uuid, date, text)', 'withdraw_extension(uuid)', 'answer_extension(uuid, boolean)', 'report_extension(uuid, text)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end;
$$;
