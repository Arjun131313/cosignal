-- =============================================================================
-- Phase 9 security review (21 December 2026): fixes found by reading every
-- policy and function. See docs/assessments/security-review.md.
--
--   1. Two-step sign-in is enforced by the database, not only by the pages.
--      Before, someone with an operator's password but not their authenticator
--      code could read and write that operator's loans through the API.
--   2. Staff policies need a two-step session everywhere (stage 2 did this for
--      loans only; profiles, companies, checks and the audit log were missed).
--   3. Members can no longer write any audit entry they like. log_event()
--      accepts only the few actions the app sends; the database functions use
--      write_audit(), which the API cannot call.
--   4. An operator cannot turn an overdue loan back into "outstanding" by
--      re-recording a longer term alone. The due date shown is the last one
--      both sides recorded.
--   5. A limit on how fast one person can send messages.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Two-step sign-in in the database
-- -----------------------------------------------------------------------------
create or replace function public.has_aal2()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((auth.jwt() ->> 'aal') = 'aal2', false);
$$;

-- True when this session may use member features: it passed two-step sign-in,
-- or two-step sign-in is not required (not an operator) and not switched on.
create or replace function public.strong_session()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_aal2() or (
    not exists (select 1 from public.member_roles m where m.user_id = auth.uid() and m.role = 'operator')
    and not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified')
  );
$$;

-- The signed-in member, or null when their session still owes a code. The
-- functions members call use this instead of auth.uid(), so an unfinished
-- sign-in is treated as no sign-in.
create or replace function public.member_uid()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select case when public.strong_session() then auth.uid() end;
$$;

revoke all on function public.has_aal2()       from public, anon;
revoke all on function public.strong_session() from public, anon;
revoke all on function public.member_uid()     from public, anon, authenticated;
grant execute on function public.has_aal2()       to authenticated, service_role;
grant execute on function public.strong_session() to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 3a. The internal way to write the audit log
-- -----------------------------------------------------------------------------
create or replace function public.write_audit(p_action text, p_target text, p_reason text)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_id bigint;
begin
  if p_action is null or btrim(p_action) = '' then raise exception 'action is required'; end if;
  insert into public.audit_log (actor_id, action, target, reason)
  values (auth.uid(), p_action, p_target, p_reason)
  returning id into new_id;
  return new_id;
end;
$$;
revoke all on function public.write_audit(text, text, text) from public, anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Rewrite the existing functions in place. Only two words change in each body:
--   auth.uid()          -> (select public.member_uid())
--   public.log_event(   -> public.write_audit(
-- Named one by one, so nothing is changed by accident. A test checks that no
-- function members can call was missed (test_35).
-- -----------------------------------------------------------------------------
do $$
declare
  f regprocedure;
  def text;
begin
  foreach f in array array[
    'public.deal_side(uuid)',
    'public.create_deal(text, text, integer, numeric, integer, date)',
    'public.accept_deal_invite(text, integer, numeric, integer, date)',
    'public.withdraw_deal_invite(uuid)',
    'public.record_deal_terms(uuid, integer, numeric, integer, date)',
    'public.record_milestone_event(uuid, text, text)',
    'public.my_deals_rows()',
    'public.my_track_record()',
    'public.track_record_for_share(text)',
    'public.create_track_record_share(text)',
    'public.revoke_track_record_share(uuid)',
    'public.my_track_record_share_views()',
    'public.my_repayments()',
    'public.my_monthly_report(date)',
    'public.operator_public_profiles_rows()'
  ]::regprocedure[] loop
    def := pg_get_functiondef(f);
    if position('auth.uid()' in def) = 0 then
      raise exception '% no longer uses auth.uid(); check this migration', f;
    end if;
    def := replace(def, 'auth.uid()', '(select public.member_uid())');
    def := replace(def, 'public.log_event(', 'public.write_audit(');
    execute def;
  end loop;

  -- Staff only; already needs two-step sign-in.
  def := pg_get_functiondef('public.review_integrity_flag(bigint, text, text)'::regprocedure);
  execute replace(def, 'public.log_event(', 'public.write_audit(');
end;
$$;

-- Tables: an extra rule on top of the existing ones (restrictive = both must
-- pass). Own profile and own roles stay readable, because the app needs them
-- to know that a code is required.
create policy deals_two_step on public.deals
  as restrictive for all to authenticated using ((select public.strong_session()));
create policy deal_terms_two_step on public.deal_terms
  as restrictive for all to authenticated using ((select public.strong_session()));
create policy deal_milestones_two_step on public.deal_milestones
  as restrictive for all to authenticated using ((select public.strong_session()));
create policy milestone_events_two_step on public.milestone_events
  as restrictive for all to authenticated using ((select public.strong_session()));
create policy deal_messages_two_step on public.deal_messages
  as restrictive for all to authenticated using ((select public.strong_session()));
create policy track_record_shares_two_step on public.track_record_shares
  as restrictive for all to authenticated using ((select public.strong_session()));
create policy companies_two_step on public.companies
  as restrictive for all to authenticated using ((select public.strong_session()));
create policy company_officers_two_step on public.company_officers
  as restrictive for all to authenticated using ((select public.strong_session()));
create policy verification_checks_two_step on public.verification_checks
  as restrictive for all to authenticated using ((select public.strong_session()));
create policy profiles_update_two_step on public.profiles
  as restrictive for update to authenticated using ((select public.strong_session()));
create policy member_roles_insert_two_step on public.member_roles
  as restrictive for insert to authenticated with check ((select public.strong_session()));
create policy member_roles_delete_two_step on public.member_roles
  as restrictive for delete to authenticated using ((select public.strong_session()));

-- -----------------------------------------------------------------------------
-- 2. Staff read other people's rows only with two-step sign-in
-- -----------------------------------------------------------------------------
alter policy profiles_select_staff            on public.profiles            using ((select public.is_staff_aal2()));
alter policy member_roles_select_staff        on public.member_roles        using ((select public.is_staff_aal2()));
alter policy staff_roles_select_staff         on public.staff_roles         using ((select public.is_staff_aal2()));
alter policy companies_select_staff           on public.companies           using ((select public.is_staff_aal2()));
alter policy verification_checks_select_staff on public.verification_checks using ((select public.is_staff_aal2()));
alter policy audit_log_select_staff           on public.audit_log           using ((select public.is_staff_aal2()));

-- -----------------------------------------------------------------------------
-- 3b. What the app itself may add to the audit log
-- -----------------------------------------------------------------------------
create or replace function public.log_event(action text, target text, reason text)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'sign in required' using errcode = '42501'; end if;
  if log_event.action is null or log_event.action not in (
       'roles.updated', 'profile.updated', 'company.checked', 'company.check_blocked',
       'mfa.enrolled', 'mfa.verified', 'mfa.removed') then
    raise exception 'this action cannot be logged from the app' using errcode = '42501';
  end if;
  if char_length(coalesce(log_event.target, '')) > 200 or char_length(coalesce(log_event.reason, '')) > 500 then
    raise exception 'audit entry is too long' using errcode = '22023';
  end if;
  if (select count(*) from public.audit_log a
       where a.actor_id = auth.uid() and a.created_at > now() - interval '1 hour') >= 500 then
    raise exception 'too many actions just now, try again later' using errcode = '54000';
  end if;
  return public.write_audit(log_event.action, log_event.target, log_event.reason);
end;
$$;

create index audit_log_actor_idx on public.audit_log (actor_id, created_at desc);

-- -----------------------------------------------------------------------------
-- 4. The due date both sides last agreed
-- -----------------------------------------------------------------------------
-- Null when the two sides have never recorded the same terms. Such a loan is
-- already shown as self-reported.
create or replace function public.agreed_due_on(p_deal_id uuid)
returns date
language sql
stable
security definer
set search_path = ''
as $$
  select (x.start_on + make_interval(months => x.term_months))::date
  from public.deal_terms x
  where x.deal_id = p_deal_id
    and (x.amount_pounds, x.term_months, x.start_on) = (
      -- What the other side had on record at that moment.
      select o.amount_pounds, o.term_months, o.start_on
      from public.deal_terms o
      where o.deal_id = x.deal_id and o.party <> x.party and o.id < x.id
      order by o.id desc limit 1)
  order by x.id desc
  limit 1;
$$;
revoke all on function public.agreed_due_on(uuid) from public, anon, authenticated;

create or replace function public.track_record_loans(p_operator_id uuid)
returns table (
  deal_id uuid, title text, basis text, amount_pounds integer, start_on date, due_on date,
  terms_match boolean, outcome text, delay_reported boolean, disputed boolean, investor_id uuid
)
language sql
stable
security definer
set search_path = ''
as $$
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
         case when l.status = 'active' and l.terms_match and l.clear then 'both' else 'self_reported' end,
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
$$;

-- -----------------------------------------------------------------------------
-- 5. Message rate limit
-- -----------------------------------------------------------------------------
create or replace function public.deal_messages_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.deal_messages m
       where m.sender_id = new.sender_id and m.created_at > now() - interval '1 hour') >= 100 then
    raise exception 'too many messages just now, try again later' using errcode = '54000';
  end if;
  return new;
end;
$$;
revoke all on function public.deal_messages_rate_limit() from public, anon, authenticated;

create index deal_messages_sender_idx on public.deal_messages (sender_id, created_at desc);
create trigger deal_messages_rate_limit before insert on public.deal_messages
  for each row execute function public.deal_messages_rate_limit();
