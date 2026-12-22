-- =============================================================================
-- Fixes from the site audit of 22 December 2026
--
-- 1. When a member changes their name, the other side of each loan is told and
--    can see the earlier name. Kept only for changes made while a loan is open
--    to someone else, and deleted when the account closes.
-- 2. Both sides see the same outcome while staff review a loan.
-- 3. A loan counts as "confirmed by both" only once both sides confirm that the
--    funds were transferred (step 5). To go back, make funds_confirmed() return true.
-- 4. The database itself refuses impossible start dates, and refuses to drop the
--    operator role from someone with loan records.
-- 5. A lost loan code can be replaced.
-- 6. One call reads the steps of all my loans, instead of one call for each.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Name changes
-- -----------------------------------------------------------------------------
create table public.name_changes (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  old_name   text not null,
  new_name   text not null,
  changed_at timestamptz not null default now()
);
create index name_changes_user_idx on public.name_changes (user_id, id);
comment on table public.name_changes is
  'Names a member used while they had a loan record. Shown only to the other side of those loans, through deal_name_changes().';
alter table public.name_changes enable row level security; -- no policies: read through functions only
revoke all on table public.name_changes from public, anon, authenticated, service_role;

create or replace function public.name_changes_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Only closing or deleting the account removes this history.
  if tg_op = 'DELETE' and (public.is_closed(old.user_id) or not exists (select 1 from public.profiles p where p.id = old.user_id)) then
    return old;
  end if;
  raise exception 'name_changes is append-only (% blocked)', tg_op using errcode = '42501';
end;
$$;
revoke all on function public.name_changes_guard() from public, anon, authenticated, service_role;
create trigger name_changes_no_update_delete before update or delete on public.name_changes
  for each row execute function public.name_changes_guard();

create or replace function public.profile_name_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  d record;
begin
  if btrim(old.full_name) = '' or btrim(new.full_name) = btrim(old.full_name) or public.is_closed(new.id) then return null; end if;
  if not exists (select 1 from public.deals x where new.id in (x.operator_id, x.investor_id) and x.status in ('active', 'invited')) then return null; end if;
  insert into public.name_changes (user_id, old_name, new_name) values (new.id, old.full_name, new.full_name);
  for d in select x.id, case when x.operator_id = new.id then x.investor_id else x.operator_id end as other
             from public.deals x where new.id in (x.operator_id, x.investor_id) and x.status = 'active' loop
    -- One unread alert per loan, however many times the name changes.
    delete from public.notifications n where n.user_id = d.other and n.kind = 'loan_name_changed' and n.target_id = d.id and n.read_at is null;
    perform public.notify_member(d.other, 'loan_name_changed', d.id);
  end loop;
  return null;
end;
$$;
revoke all on function public.profile_name_changed() from public, anon, authenticated, service_role;
create trigger profiles_name_changed after update of full_name on public.profiles
  for each row execute function public.profile_name_changed();

create or replace function public.forget_name_changes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.name_changes where user_id = new.user_id;
  return null;
end;
$$;
revoke all on function public.forget_name_changes() from public, anon, authenticated, service_role;
create trigger closed_accounts_forget_name_changes after insert on public.closed_accounts
  for each row execute function public.forget_name_changes();

-- Name changes by either side since they were part of this loan. Only the two
-- sides see them. Someone who joined later never has an older name shown; an
-- operator who started the record does, because their name is on the invitation.
create or replace function public.deal_name_changes(p_deal_id uuid)
returns table (party text, old_name text, new_name text, changed_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select case when c.user_id = d.operator_id then 'operator' else 'investor' end, c.old_name, c.new_name, c.changed_at
    from public.deals d join public.name_changes c on c.user_id in (d.operator_id, d.investor_id)
   where d.id = p_deal_id and public.strong_session() and public.is_deal_party(p_deal_id) 
     and c.changed_at >= case when d.creator_side = 'operator' and c.user_id = d.operator_id then d.created_at else d.accepted_at end
   order by c.id;
$$;
revoke all on function public.deal_name_changes(uuid) from public, anon, service_role;
grant execute on function public.deal_name_changes(uuid) to authenticated;

-- A member's copy of their data. Added to whatever version of the function is there.
do $$
declare
  def text := pg_get_functiondef('public.export_my_data()'::regprocedure);
  anchor constant text := E'    ''roles'', (select';
begin
  if strpos(def, anchor) = 0 then raise exception 'export_my_data(): place to add name changes not found'; end if;
  execute replace(def, anchor, E'    ''earlier_names'', (select coalesce(jsonb_agg(jsonb_build_object(''name'', c.old_name, ''changed_to'', c.new_name, ''changed_at'', c.changed_at) order by c.id), ''[]'') from public.name_changes c where c.user_id = me),\n' || anchor);
end;
$$;

-- -----------------------------------------------------------------------------
-- 2 and 3. The same outcome for both sides, and what "confirmed by both" means
-- -----------------------------------------------------------------------------
create or replace function public.funds_confirmed(p_deal_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.deal_milestones m
                  where m.deal_id = p_deal_id and m.pos = 5 and public.milestone_status(m.id) in ('both', 'evidence'));
$$;
revoke all on function public.funds_confirmed(uuid) from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.track_record_loans(p_operator_id uuid)
 RETURNS TABLE(deal_id uuid, title text, basis text, amount_pounds integer, start_on date, due_on date, terms_match boolean, outcome text, delay_reported boolean, disputed boolean, investor_id uuid)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with d as (
    select d.*
    from public.deals d
    where d.operator_id = p_operator_id
      and (d.status = 'active' or (d.status = 'invited' and d.creator_side = 'operator'))
  ),
  t as (
    select distinct on (x.deal_id, x.party) x.deal_id, x.party, x.amount_pounds, x.term_months, x.start_on
    from public.deal_terms x join d on d.id = x.deal_id
    order by x.deal_id, x.party, x.id desc
  ),
  repay as (
    select m.deal_id, m.id as milestone_id
    from public.deal_milestones m join d on d.id = m.deal_id
    where m.pos = 9
  ),
  l as (
    select d.id, d.title, d.status, d.investor_id, op.amount_pounds, op.start_on,
           -- One side re-recording its terms alone does not move the due date.
           coalesce(public.agreed_due_on(d.id), (op.start_on + make_interval(months => op.term_months))::date) as due_on,
           case when d.status = 'active' then
             (inv.amount_pounds, inv.term_months, inv.start_on) is not distinct from (op.amount_pounds, op.term_months, op.start_on)
           end as terms_match,
           r.milestone_id as repay_milestone
    from d
    join t op on op.deal_id = d.id and op.party = 'operator'
    left join t inv on inv.deal_id = d.id and inv.party = 'investor'
    left join repay r on r.deal_id = d.id
  ),
  c as (select l.*, public.integrity_status(l.id) = 'clear' as clear from l)
  select l.id,
         l.title,
         case when l.status = 'active' and l.terms_match and l.clear and public.funds_confirmed(l.id) then 'both' else 'self_reported' end,
         l.amount_pounds,
         l.start_on,
         l.due_on,
         l.terms_match,
         -- A flagged loan can be "repaid", never "repaid on time".
         public.repayment_outcome(l.repay_milestone, l.due_on, l.terms_match and l.clear),
         exists (select 1 from public.milestone_events e where e.deal_id = l.id and e.kind = 'delay'),
         exists (select 1 from public.deal_milestones m where m.deal_id = l.id and public.milestone_status(m.id) = 'disputed'),
         l.investor_id
  from c l;
$function$;

CREATE OR REPLACE FUNCTION public.my_repayments()
 RETURNS TABLE(deal_id uuid, title text, my_side text, deal_status text, amount_pounds integer, start_on date, due_on date, terms_match boolean, outcome text, next_step_pos smallint, next_step_title text, next_step_status text, delay_reported boolean, disputed boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with me as (select (select public.member_uid()) as id),
  d as (
    select d.*, case when d.operator_id = me.id then 'operator' else 'investor' end as side
    from public.deals d, me
    where me.id is not null
      and (d.operator_id = me.id or d.investor_id = me.id)
      and (d.status = 'active' or (d.status = 'invited' and d.created_by = me.id))
  ),
  t as (
    select distinct on (x.deal_id, x.party) x.deal_id, x.party, x.amount_pounds, x.term_months, x.start_on
    from public.deal_terms x join d on d.id = x.deal_id
    order by x.deal_id, x.party, x.id desc
  ),
  ms as (
    select m.deal_id, m.id as milestone_id, m.pos, m.title, public.milestone_status(m.id) as status,
           exists (select 1 from public.milestone_events e where e.milestone_id = m.id and e.kind = 'delay') as delayed
    from public.deal_milestones m join d on d.id = m.deal_id
  ),
  nxt as (
    select distinct on (ms.deal_id) ms.deal_id, ms.pos, ms.title, ms.status
    from ms where ms.status not in ('both', 'evidence', 'cancelled')
    order by ms.deal_id, ms.pos
  )
  select d.id, d.title, d.side, d.status,
         mine.amount_pounds, mine.start_on,
         (mine.start_on + make_interval(months => mine.term_months))::date,
         case when d.status = 'active' then
           (other.amount_pounds, other.term_months, other.start_on) is not distinct from (mine.amount_pounds, mine.term_months, mine.start_on)
         end,
         public.repayment_outcome(r.milestone_id, (mine.start_on + make_interval(months => mine.term_months))::date,
           case when d.status = 'active' then
             (other.amount_pounds, other.term_months, other.start_on) is not distinct from (mine.amount_pounds, mine.term_months, mine.start_on)
             and public.integrity_status(d.id) = 'clear' -- as on the operator's track record
           end),
         nxt.pos, nxt.title, nxt.status,
         exists (select 1 from ms x where x.deal_id = d.id and x.delayed),
         exists (select 1 from ms x where x.deal_id = d.id and x.status = 'disputed')
  from d
  join t mine on mine.deal_id = d.id and mine.party = d.side
  left join t other on other.deal_id = d.id and other.party <> d.side
  left join ms r on r.deal_id = d.id and r.pos = 9
  left join nxt on nxt.deal_id = d.id
  order by (mine.start_on + make_interval(months => mine.term_months)) asc;
$function$;

-- -----------------------------------------------------------------------------
-- 4. Start dates and the operator role
-- -----------------------------------------------------------------------------
create or replace function public.check_terms(p_amount integer, p_rate numeric, p_term integer, p_start date)
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if p_amount is null or p_amount < 1 or p_amount > 100000000 then
    raise exception 'amount must be between £1 and £100,000,000' using errcode = '22023';
  end if;
  if p_rate is null or p_rate < 0 or p_rate > 100 then
    raise exception 'rate must be between 0 and 100' using errcode = '22023';
  end if;
  if p_term is null or p_term < 1 or p_term > 600 then
    raise exception 'term must be between 1 and 600 months' using errcode = '22023';
  end if;
  if p_start is null then
    raise exception 'start date is required' using errcode = '22023';
  end if;
  if p_start < date '1990-01-01' or p_start > current_date + interval '2 years' then
    raise exception 'check the year of the start date' using errcode = '22023';
  end if;
end;
$$;
revoke all on function public.check_terms(integer, numeric, integer, date) from public, anon, authenticated;

-- True when the caller is the operator on a loan both sides joined.
create or replace function public.has_operator_loans()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.deals d where d.operator_id = (select public.member_uid()) and d.status = 'active');
$$;
revoke all on function public.has_operator_loans() from public, anon, service_role;
grant execute on function public.has_operator_loans() to authenticated;
create policy member_roles_operator_stays_with_loans on public.member_roles
  as restrictive for delete to authenticated
  using (role <> 'operator' or not (select public.has_operator_loans()));

-- -----------------------------------------------------------------------------
-- 5. A new code for a loan nobody has joined yet. The old code stops working.
-- -----------------------------------------------------------------------------
create or replace function public.renew_deal_invite(p_deal_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select public.member_uid());
  d public.deals%rowtype;
  code text;
begin
  if me is null then raise exception 'sign in required' using errcode = '42501'; end if;
  select * into d from public.deals where id = p_deal_id and created_by = me and status = 'invited' for update;
  if not found then raise exception 'no open invite of yours with that id' using errcode = 'P0002'; end if;
  if d.invite_reserved_for is not null then
    raise exception 'someone has already opened an account with this invitation, so no new code is needed' using errcode = '22023';
  end if;
  code := upper(substr(md5(gen_random_uuid()::text || gen_random_uuid()::text), 1, 16));
  code := substr(code, 1, 4) || '-' || substr(code, 5, 4) || '-' || substr(code, 9, 4) || '-' || substr(code, 13, 4);
  update public.deals set invite_code_hash = public.invite_code_hash(code), invite_expires_at = now() + interval '14 days' where id = d.id;
  perform public.write_audit('deal.code_renewed', 'deal:' || d.id, null);
  return code;
end;
$$;
revoke all on function public.renew_deal_invite(uuid) from public, anon, service_role;
grant execute on function public.renew_deal_invite(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 6. The steps of every loan I am part of, in one call
-- -----------------------------------------------------------------------------
create or replace function public.my_milestone_states()
returns table (id uuid, deal_id uuid, pos smallint, title text, status text, operator_position text, investor_position text)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.deal_id, m.pos, m.title, public.milestone_status(m.id),
         public.milestone_party_position(m.id, 'operator'), public.milestone_party_position(m.id, 'investor')
    from public.deals d join public.deal_milestones m on m.deal_id = d.id
   where d.status = 'active' and (select public.member_uid()) in (d.operator_id, d.investor_id)
   order by m.deal_id, m.pos;
$$;
revoke all on function public.my_milestone_states() from public, anon, service_role;
grant execute on function public.my_milestone_states() to authenticated;
