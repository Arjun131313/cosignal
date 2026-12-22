-- =============================================================================
-- A track record link a bank or broker can open without an account. OFF.
--
--   * The 'public_track_records' switch starts off, and stays off until a
--     solicitor has said an operator may show this to people outside the site.
--     While it is off no such link can be made, and none opens.
--   * The operator chooses it link by link. A link made earlier, or without the
--     tick, still needs an account.
--   * A visitor sees the same rounded figures as a member: no lender, loan name
--     or interest rate. Views are not counted, because messaging apps open links
--     by themselves to draw a preview.
-- =============================================================================

do $$
declare def text := (select pg_get_constraintdef(oid) from pg_constraint where conname = 'platform_switches_key_check');
begin
  if strpos(def, '''listings''::text') = 0 then raise exception 'platform_switches_key_check: place to add public_track_records not found'; end if;
  alter table public.platform_switches drop constraint platform_switches_key_check;
  execute 'alter table public.platform_switches add constraint platform_switches_key_check ' || replace(def, '''listings''::text', '''listings''::text, ''public_track_records''::text');
end;
$$;
insert into public.platform_switches (key) values ('public_track_records');

alter table public.track_record_shares add column for_visitors boolean not null default false;
grant select (for_visitors) on public.track_record_shares to authenticated;

create or replace function public.visitor_links_open()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.strong_session() and exists (select 1 from public.platform_switches s where s.key = 'public_track_records' and s.enabled);
$$;

-- Making a link: one more choice. Everything else stays as it was.
do $$
declare
  def text := pg_get_functiondef('public.create_track_record_share(text)'::regprocedure);
  pair text[];
begin
  foreach pair slice 1 in array array[
    ['(p_label text)', '(p_label text, p_for_visitors boolean DEFAULT false)'],
    ['(operator_id, token_hash, label)', '(operator_id, token_hash, label, for_visitors)'],
    ['btrim(p_label))' || E'\n', 'btrim(p_label), coalesce(p_for_visitors, false))' || E'\n'],
    ['  tok := upper(', '  if p_for_visitors and not public.visitor_links_open() then raise exception ''links that open without an account are switched off'' using errcode = ''42501''; end if;' || E'\n  tok := upper(']
  ] loop
    if strpos(def, pair[1]) = 0 then raise exception 'create_track_record_share(): "%" not found', pair[1]; end if;
    def := replace(def, pair[1], pair[2]);
  end loop;
  drop function public.create_track_record_share(text);
  execute def;
end;
$$;
revoke all on function public.create_track_record_share(text, boolean) from public, anon;
grant execute on function public.create_track_record_share(text, boolean) to authenticated;

-- The choice is fixed when the link is made, like the rest of it.
do $$
declare def text := pg_get_functiondef('public.track_record_shares_guard()'::regprocedure);
begin
  if strpos(def, 'or new.label <> old.label') = 0 then raise exception 'track_record_shares_guard(): place to add for_visitors not found'; end if;
  execute replace(def, 'or new.label <> old.label', 'or new.label <> old.label or new.for_visitors <> old.for_visitors');
  def := pg_get_functiondef('public.export_my_data()'::regprocedure);
  if strpos(def, '''turned_off_at'', t.revoked_at') = 0 then raise exception 'export_my_data(): place to add for_visitors not found'; end if;
  execute replace(def, '''turned_off_at'', t.revoked_at', '''opens_without_an_account'', t.for_visitors, ''turned_off_at'', t.revoked_at');
end;
$$;

-- Everything a visitor's page needs, or nothing at all.
create or replace function public.visitor_track_record(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with s as (
    select t.operator_id from public.track_record_shares t
     where t.token_hash = encode(sha256(convert_to(upper(btrim(coalesce(p_token, ''))), 'UTF8')), 'hex')
       and t.for_visitors and t.revoked_at is null and not public.is_suspended(t.operator_id) and not public.is_closed(t.operator_id)
       and exists (select 1 from public.member_roles m where m.user_id = t.operator_id and m.role = 'operator')
       and exists (select 1 from public.platform_switches w where w.key = 'public_track_records' and w.enabled)),
  loans as (select l.* from s cross join lateral public.track_record_loans(s.operator_id) l),
  lenders as (select count(*) as n, count(*) filter (where l.basis = 'both') as n_both from loans l where l.investor_id is not null group by l.investor_id),
  company as (select c.* from public.companies c join s on s.operator_id = c.owner_id order by c.checked_at desc limit 1)
  select jsonb_build_object(
    'operator', (select jsonb_build_object('full_name', p.full_name, 'location', p.location, 'company_name', c.name, 'company_number', c.company_number, 'company_source', c.source, 'company_checked_at', c.checked_at,
        'business_type', b.business_type, 'trading_name', b.trading_name, 'trading_since', b.trading_since, 'business_saved_at', b.updated_at)
      from public.profiles p left join company c on true left join public.operator_businesses b on b.user_id = p.id where p.id = s.operator_id),
    -- As operator_company_facts() gives members: an earlier insolvency is not left out.
    'facts', (select coalesce(jsonb_agg(to_jsonb(f)), '[]') from (
      select c.company_number, c.name as company_name, true as linked, c.proven_at,
             exists (select 1 from public.company_officers o where o.company_id = c.id and o.matches_owner and o.resigned_on is null) as director_match,
             c.has_insolvency_history as had_insolvency, null::timestamptz as unlinked_at
        from public.companies c where c.owner_id = s.operator_id
      union all
      select h.company_number, h.name, false, null, false, true, h.unlinked_at from public.company_history h
       where h.owner_id = s.operator_id and h.had_insolvency and not exists (select 1 from public.companies c where c.company_number = h.company_number and c.owner_id = h.owner_id)) f),
    'loans', (select coalesce(jsonb_agg(jsonb_build_object('basis', l.basis, 'amount_pounds', greatest(5000, (round(l.amount_pounds / 5000.0) * 5000))::integer,
        'start_month', date_trunc('month', l.start_on)::date, 'due_month', date_trunc('month', l.due_on)::date, 'outcome', l.outcome, 'delay_reported', l.delay_reported, 'disputed', l.disputed,
        'repeat_lenders', (select count(*) from lenders where n > 1), 'repeat_lenders_confirmed', (select count(*) from lenders where n_both > 1),
        'terms_differ', (select count(*) from loans x where x.terms_match = false)) order by l.start_on desc), '[]') from loans l),
    -- What the operator said is held back until the lender has answered, so a lender cannot read it here first.
    'past', (select coalesce(jsonb_agg(jsonb_build_object('amount_pounds', greatest(5000, (round(r.amount_pounds / 5000.0) * 5000))::integer,
        'start_month', date_trunc('month', r.start_on)::date, 'due_month', date_trunc('month', r.due_on)::date, 'state', r.state, 'result', case when r.inv_outcome is not null then r.result end) order by r.start_on desc), '[]')
      from public.past_loan_groups g cross join lateral public.past_loan_results(g.id) r where g.operator_id = s.operator_id))
  from s;
$$;

-- A member's link to past loans also stops working while the operator is suspended.
do $$
declare def text := pg_get_functiondef('public.past_loans_for_share(text)'::regprocedure);
begin
  if strpos(def, 's.revoked_at is null') = 0 then raise exception 'past_loans_for_share(): place to add the suspension check not found'; end if;
  execute replace(def, 's.revoked_at is null', 's.revoked_at is null and not public.is_suspended(s.operator_id)');
end;
$$;

revoke all on function public.visitor_links_open(), public.visitor_track_record(text) from public, anon, authenticated;
grant execute on function public.visitor_links_open() to authenticated;
grant execute on function public.visitor_track_record(text) to anon;
