-- =============================================================================
-- What secures a loan, and watching the operator's company.
--
--   1. loan_security: each side records what secures the loan and the date of
--      any charge, as they do the terms. Every version is kept.
--   2. company_charges: charges read from Companies House with the rest of the
--      operator's company record. A loan's two sides see whether a charge with
--      a date near theirs is on the register. Nobody is shown the names on
--      other charges, only a count.
--   3. company_changes: what is different from the last read (charge,
--      insolvency, director, accounts, status). Facts from the register only,
--      with no names and no opinion.
--   4. The 'company_watch' switch, OFF: while it is off nothing is read on a
--      timer and no lender is alerted. It needs real Companies House checks.
--
-- Looks only at the company the operator linked. The borrower may be another
-- company, and the pages say so.
-- =============================================================================

do $$
declare def text := (select pg_get_constraintdef(oid) from pg_constraint where conname = 'platform_switches_key_check');
begin
  if strpos(def, '''listings''::text') = 0 then raise exception 'platform_switches_key_check: place to add company_watch not found'; end if;
  alter table public.platform_switches drop constraint platform_switches_key_check;
  execute 'alter table public.platform_switches add constraint platform_switches_key_check ' || replace(def, '''listings''::text', '''listings''::text, ''company_watch''::text');
end;
$$;
insert into public.platform_switches (key) values ('company_watch');

-- -----------------------------------------------------------------------------
-- 1. What secures the loan
-- -----------------------------------------------------------------------------
create table public.loan_security (
  id         bigint generated always as identity primary key,
  deal_id    uuid not null references public.deals (id) on delete cascade,
  party      text not null check (party in ('operator', 'investor')),
  kinds      text[] not null check (cardinality(kinds) between 1 and 5 and kinds <@ array['first_charge', 'second_charge', 'debenture', 'personal_guarantee', 'other', 'none']),
  charge_on  date,
  created_at timestamptz not null default now(),
  constraint none_stands_alone check (not ('none' = any (kinds)) or cardinality(kinds) = 1),
  constraint date_with_a_charge check (charge_on is null or kinds && array['first_charge', 'second_charge', 'debenture'])
);
create index loan_security_deal_idx on public.loan_security (deal_id, party, id);
comment on table public.loan_security is 'What each side says secures the loan. Append-only: the latest row per side is their record, earlier ones stay in the history.';
create trigger loan_security_guard before update or delete on public.loan_security for each row execute function public.repayment_history_guard();

create or replace function public.record_loan_security(p_deal_id uuid, p_kinds text[], p_charge_on date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.deals%rowtype;
  side text;
  wanted text[] := (select array_agg(distinct k order by k) from unnest(p_kinds) k);
  latest public.loan_security%rowtype;
begin
  if not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  select * into d from public.deals where id = p_deal_id and status = 'active' for update;
  side := public.deal_side(d.id);
  if side is null then raise exception 'not your loan' using errcode = '42501'; end if;
  if wanted is null or not wanted <@ array['first_charge', 'second_charge', 'debenture', 'personal_guarantee', 'other', 'none'] then
    raise exception 'choose what secures the loan, or none' using errcode = '22023';
  end if;
  if 'none' = any (wanted) and cardinality(wanted) > 1 then raise exception 'choose none on its own' using errcode = '22023'; end if;
  if p_charge_on is not null and not wanted && array['first_charge', 'second_charge', 'debenture'] then raise exception 'a charge date needs a charge or debenture' using errcode = '22023'; end if;
  if p_charge_on > current_date or p_charge_on < date '1990-01-01' then raise exception 'enter the date the charge was signed, today or earlier' using errcode = '22023'; end if;
  select * into latest from public.loan_security s where s.deal_id = d.id and s.party = side order by s.id desc limit 1;
  if latest.kinds = wanted and latest.charge_on is not distinct from p_charge_on then return; end if;
  if (select count(*) from public.loan_security s where s.deal_id = d.id) >= 100 then raise exception 'too many changes to this record' using errcode = '54000'; end if;
  insert into public.loan_security (deal_id, party, kinds, charge_on) values (d.id, side, wanted, p_charge_on);
  perform public.notify_once(case side when 'operator' then d.investor_id else d.operator_id end, 'security_recorded', d.id);
  perform public.write_audit('security.recorded', 'deal:' || d.id, null);
end;
$$;

-- -----------------------------------------------------------------------------
-- 2 and 3. The company record
-- -----------------------------------------------------------------------------
alter table public.companies add column charges_read_at timestamptz, add column watch_tried_at timestamptz;

create table public.company_charges (
  id               uuid primary key default gen_random_uuid(),
  company_id       uuid not null references public.companies (id) on delete cascade,
  charge_ref       text not null,
  status           text not null,
  created_on       date,
  delivered_on     date,
  satisfied_on     date,
  persons_entitled text[] not null default '{}',
  unique (company_id, charge_ref)
);
comment on table public.company_charges is 'Charges on the register at the last read. persons_entitled is used only to see whether a lender''s own name is there; no lender is shown another name.';

create table public.company_changes (
  id             bigint generated always as identity primary key,
  operator_id    uuid not null references public.profiles (id) on delete cascade,
  company_number text not null,
  kind           text not null check (kind in ('charge_added', 'charge_satisfied', 'insolvency', 'director_appointed', 'director_resigned', 'accounts_overdue', 'accounts_up_to_date', 'status_changed', 'linked', 'unlinked')),
  detail         text check (char_length(detail) <= 60),
  happened_on    date,
  source         text not null check (source in ('companies_house', 'fixture')),
  noticed_at     timestamptz not null default now()
);
create index company_changes_operator_idx on public.company_changes (operator_id, id);
comment on table public.company_changes is 'Differences between two reads of an operator''s company record. Register facts only, no names. Kept if the company is unlinked.';

-- An operator may link and unlink a company, and lenders are shown that they did,
-- so a change cannot be hidden by unlinking the company while it happens.
create or replace function public.company_link_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare c public.companies%rowtype;
begin
  if tg_op = 'DELETE' then c := old; else c := new; end if;
  -- When a login is deleted its profile has already gone, and there is nobody left to tell.
  if not exists (select 1 from public.profiles p where p.id = c.owner_id) then return null; end if;
  insert into public.company_changes (operator_id, company_number, kind, source)
  values (c.owner_id, c.company_number, case tg_op when 'DELETE' then 'unlinked' else 'linked' end, c.source);
  if tg_op = 'DELETE' then
    perform public.notify_once(d.investor_id, 'company_changed', d.id) from public.deals d
      where d.operator_id = c.owner_id and d.status = 'active' and not public.deal_repaid(d.id);
  end if;
  return null;
end;
$$;
create trigger companies_link_changed after insert or delete on public.companies
  for each row execute function public.company_link_changed();

-- Saves one read of a company, with what changed since the last one, in one step.
create or replace function public.save_company_read(p_company_id uuid, p_company jsonb, p_officers jsonb, p_charges jsonb, p_changes jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.companies%rowtype;
  watching boolean := exists (select 1 from public.platform_switches s where s.key = 'company_watch' and s.enabled);
begin
  select * into c from public.companies where id = p_company_id for update;
  if not found then raise exception 'company not found' using errcode = 'P0002'; end if;
  update public.companies set
    name = p_company ->> 'name', status = p_company ->> 'status', incorporated_on = (p_company ->> 'incorporated_on')::date,
    registered_address = nullif(p_company -> 'registered_address', 'null'::jsonb),
    sic_codes = (select coalesce(array_agg(x), '{}') from jsonb_array_elements_text(p_company -> 'sic_codes') x),
    has_insolvency_history = (p_company ->> 'has_insolvency_history')::boolean, has_charges = (p_company ->> 'has_charges')::boolean,
    accounts_overdue = (p_company ->> 'accounts_overdue')::boolean, last_accounts_made_up_to = (p_company ->> 'last_accounts_made_up_to')::date,
    source = p_company ->> 'source', checked_at = (p_company ->> 'checked_at')::timestamptz, charges_read_at = (p_company ->> 'checked_at')::timestamptz
  where id = c.id;
  delete from public.company_officers where company_id = c.id;
  insert into public.company_officers (company_id, name, officer_role, appointed_on, resigned_on, matches_owner)
  select c.id, o.name, o.officer_role, o.appointed_on, o.resigned_on, o.matches_owner
    from jsonb_to_recordset(p_officers) as o (name text, officer_role text, appointed_on date, resigned_on date, matches_owner boolean);
  delete from public.company_charges where company_id = c.id;
  insert into public.company_charges (company_id, charge_ref, status, created_on, delivered_on, satisfied_on, persons_entitled)
  select c.id, x.charge_ref, x.status, x.created_on, x.delivered_on, x.satisfied_on, coalesce(x.persons_entitled, '{}')
    from jsonb_to_recordset(p_charges) as x (charge_ref text, status text, created_on date, delivered_on date, satisfied_on date, persons_entitled text[])
  on conflict (company_id, charge_ref) do nothing;
  if jsonb_array_length(p_changes) = 0 then return; end if;
  insert into public.company_changes (operator_id, company_number, kind, detail, happened_on, source)
  select c.owner_id, c.company_number, x.kind, x.detail, x.happened_on, p_company ->> 'source'
    from jsonb_to_recordset(p_changes) as x (kind text, detail text, happened_on date);
  if watching then
    perform public.notify_once(d.investor_id, 'company_changed', d.id) from public.deals d
      where d.operator_id = c.owner_id and d.status = 'active' and not public.deal_repaid(d.id);
    perform public.notify_once(c.owner_id, 'my_company_changed', c.id);
  end if;
end;
$$;

-- Companies to read next: linked to an operator with a loan not yet confirmed as repaid, longest
-- untried first. Marked as tried here, so one that always fails cannot hold up the rest.
create or replace function public.companies_to_watch(p_limit integer)
returns table (company_id uuid, company_number text)
language sql
security definer
set search_path = ''
as $$
  update public.companies t set watch_tried_at = now() where t.id in (select c.id from public.companies c
   where exists (select 1 from public.platform_switches s where s.key = 'company_watch' and s.enabled)
     and c.source = 'companies_house' and greatest(c.checked_at, c.watch_tried_at) < now() - interval '20 hours'
     and exists (select 1 from public.deals d where d.operator_id = c.owner_id and d.status = 'active' and not public.deal_repaid(d.id))
   order by greatest(c.checked_at, c.watch_tried_at) limit least(p_limit, 50))
  returning t.id, t.company_number;
$$;

-- For the two sides of a loan, one row for each company the operator has linked:
-- is a charge with a date near theirs on the register?
create or replace function public.loan_company_record(p_deal_id uuid)
returns table (
  company_name text, company_number text, status text, source text, checked_at timestamptz, insolvency boolean, accounts_overdue boolean, charges_read boolean, watching boolean,
  charge_on date, date_changed boolean, found_created_on date, found_delivered_on date, found_status text, lender_named boolean, other_outstanding integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with d as (select x.* from public.deals x where x.id = p_deal_id and x.status = 'active' and public.strong_session() and public.is_deal_party(x.id)),
  c as (select y.* from public.companies y join d on y.owner_id = d.operator_id),
  -- The last date both sides recorded. It stays if one side changes theirs, so neither can switch the check off alone.
  sides as (select s.charge_on, max(s.id) filter (where s.party = 'operator') as op, max(s.id) filter (where s.party = 'investor') as inv
              from public.loan_security s join d on d.id = s.deal_id where s.charge_on is not null group by s.charge_on),
  agreed as (select x.charge_on from sides x where x.op is not null and x.inv is not null order by least(x.op, x.inv) desc limit 1),
  latest as (select distinct on (s.party) s.party, s.charge_on from public.loan_security s join d on d.id = s.deal_id order by s.party, s.id desc),
  dated as (select (select charge_on from agreed) as charge_on,
                   coalesce((select bool_or(l.charge_on is distinct from (select charge_on from agreed)) from latest l) and exists (select 1 from agreed), false) as date_changed),
  names as (
    select g.*, coalesce((select bool_or((select bool_and(strpos(' ' || lower(regexp_replace(e, '[^[:alnum:]]+', ' ', 'g')) || ' ', ' ' || w || ' ') > 0)
              from regexp_split_to_table(lower(btrim(regexp_replace(p.full_name, '[^[:alnum:]]+', ' ', 'g'))), ' +') w)) from unnest(g.persons_entitled) e), false) as lender_named
      from public.company_charges g join c on c.id = g.company_id cross join d left join public.profiles p on p.id = d.investor_id and position(' ' in btrim(p.full_name)) > 0),
  hit as (select distinct on (n.company_id) n.* from names n cross join dated where abs(n.created_on - dated.charge_on) <= 7 order by n.company_id, n.lender_named desc, abs(n.created_on - dated.charge_on), n.charge_ref)
  select c.name, c.company_number, c.status, c.source, c.checked_at, c.has_insolvency_history, c.accounts_overdue, c.charges_read_at is not null,
         exists (select 1 from public.platform_switches s where s.key = 'company_watch' and s.enabled),
         dated.charge_on, dated.date_changed, hit.created_on, hit.delivered_on, hit.status, hit.lender_named,
         (select count(*)::integer from names n where n.company_id = c.id and n.status in ('outstanding', 'part-satisfied') and n.id is distinct from hit.id)
    from c cross join dated left join hit on hit.company_id = c.id
   order by c.checked_at desc, c.company_number;
$$;

create or replace function public.loan_company_changes(p_deal_id uuid)
returns table (company_number text, kind text, detail text, happened_on date, source text, noticed_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select h.company_number, h.kind, h.detail, h.happened_on, h.source, h.noticed_at
    from public.company_changes h join public.deals d on d.operator_id = h.operator_id
   where d.id = p_deal_id and d.status = 'active' and public.strong_session() and public.is_deal_party(d.id)
   order by h.id desc limit 50;
$$;

-- -----------------------------------------------------------------------------
-- A copy of your data
-- -----------------------------------------------------------------------------
do $$
declare def text := pg_get_functiondef('public.export_my_data()'::regprocedure);
begin
  if strpos(def, E'    ''invitation'', (select') = 0 then raise exception 'export_my_data(): place to add security not found'; end if;
  execute replace(def, E'    ''invitation'', (select', E'    ''loan_security'', (select coalesce(jsonb_agg(jsonb_build_object(''loan'', d.title, ''side'', s.party, ''secured_by'', to_jsonb(s.kinds), ''charge_date'', s.charge_on, ''recorded_at'', s.created_at) order by d.created_at, s.id), ''[]'')
        from public.loan_security s join public.deals d on d.id = s.deal_id where me in (d.operator_id, d.investor_id)),
    ''company_charges'', (select coalesce(jsonb_agg(jsonb_build_object(''company'', c.name, ''reference'', x.charge_ref, ''status'', x.status, ''created_on'', x.created_on, ''delivered_on'', x.delivered_on, ''satisfied_on'', x.satisfied_on, ''persons_entitled'', to_jsonb(x.persons_entitled)) order by x.created_on), ''[]'')
        from public.company_charges x join public.companies c on c.id = x.company_id where c.owner_id = me),
    ''company_changes'', (select coalesce(jsonb_agg(to_jsonb(h) - array[''id'', ''operator_id''] order by h.id), ''[]'') from public.company_changes h where h.operator_id = me),
    ''invitation'', (select');
end;
$$;

-- =============================================================================
-- Row level security and privileges
-- =============================================================================
alter table public.loan_security   enable row level security;
alter table public.company_charges enable row level security;
alter table public.company_changes enable row level security;
create policy loan_security_select_sides on public.loan_security
  for select to authenticated using ((select public.strong_session()) and public.is_deal_party(deal_id));
create policy company_charges_select on public.company_charges
  for select to authenticated using (exists (select 1 from public.companies c where c.id = company_id));
create policy company_changes_select_own on public.company_changes
  for select to authenticated using (operator_id = (select auth.uid()) and (select public.strong_session()));
revoke all on table public.loan_security, public.company_charges, public.company_changes from public, anon, authenticated, service_role;
grant select on public.loan_security, public.company_charges, public.company_changes to authenticated;
grant select on public.company_charges to service_role;

do $$
declare f text;
begin
  revoke all on function public.company_link_changed() from public, anon, authenticated, service_role;
  foreach f in array array['save_company_read(uuid, jsonb, jsonb, jsonb, jsonb)', 'companies_to_watch(integer)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
  foreach f in array array['record_loan_security(uuid, text[], date)', 'loan_company_record(uuid)', 'loan_company_changes(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end;
$$;
