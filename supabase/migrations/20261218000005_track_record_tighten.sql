-- =============================================================================
-- Stage 3a follow-up: tighten the track record after the copy and privacy
-- reviews of 18 December 2026.
--
--   1. "Confirmed by both" now needs the lender to have joined the record AND
--      to have recorded the same amount, term and start date. Joining alone is
--      not confirming (two-key rule). A loan whose terms differ counts as
--      recorded by the operator only, and the gap is listed.
--   2. Shared links no longer return a lender number on each loan, which let a
--      viewer group loans by lender. They return two totals instead: how many
--      lenders lent more than once (all loans, and confirmed loans only).
--   3. Shared links no longer say which loan has differing terms. They return a
--      total count of loans whose terms differ.
--   4. Rounded amounts never show as £0: the smallest shown is £5,000.
--   5. Operators see how many times a link was opened, not when. A link is
--      usually made for one named person, so a date would say when that
--      person looked.
-- =============================================================================

-- 1. Basis needs matching terms ------------------------------------------------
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
    select m.deal_id, public.milestone_status(m.id) as status,
           exists (select 1 from public.milestone_events e where e.milestone_id = m.id and e.kind = 'delay') as late
    from public.deal_milestones m join d on d.id = m.deal_id
    where m.pos = 9
  ),
  l as (
    select d.id, d.title, d.status, d.investor_id, op.amount_pounds, op.start_on, op.term_months,
           case when d.status = 'active' then
             (inv.amount_pounds, inv.term_months, inv.start_on) is not distinct from (op.amount_pounds, op.term_months, op.start_on)
           end as terms_match,
           r.status as repay_status, r.late
    from d
    join t op on op.deal_id = d.id and op.party = 'operator'
    left join t inv on inv.deal_id = d.id and inv.party = 'investor'
    left join repay r on r.deal_id = d.id
  )
  select l.id,
         l.title,
         case when l.status = 'active' and l.terms_match then 'both' else 'self_reported' end,
         l.amount_pounds,
         l.start_on,
         (l.start_on + make_interval(months => l.term_months))::date,
         l.terms_match,
         case
           -- 'evidence' means both confirmed and an evidence note was added.
           when l.repay_status in ('both', 'evidence') and l.late then 'repaid_late'
           when l.repay_status in ('both', 'evidence') then 'repaid_on_time'
           when (l.start_on + make_interval(months => l.term_months))::date < current_date then 'overdue'
           else 'outstanding'
         end,
         exists (select 1 from public.milestone_events e where e.deal_id = l.id and e.kind = 'delay'),
         exists (select 1 from public.deal_milestones m where m.deal_id = l.id and public.milestone_status(m.id) = 'disputed'),
         l.investor_id
  from l;
$$;

-- 2–4. Shared view: totals instead of per-loan lender and terms detail ----------
drop function if exists public.track_record_for_share(text);
create function public.track_record_for_share(p_token text)
returns table (
  operator_id uuid, basis text, amount_pounds integer, start_month date, due_month date,
  outcome text, delay_reported boolean, disputed boolean,
  repeat_lenders integer, repeat_lenders_confirmed integer, terms_differ integer
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  s public.track_record_shares%rowtype;
  rep integer;
  rep_conf integer;
  differ integer;
begin
  if me is null then raise exception 'sign in to view this track record' using errcode = '42501'; end if;
  select * into s from public.track_record_shares
   where token_hash = encode(sha256(convert_to(upper(btrim(coalesce(p_token, ''))), 'UTF8')), 'hex');
  if not found or s.revoked_at is not null then
    raise exception 'this link does not exist or has been turned off' using errcode = 'P0002';
  end if;
  if me <> s.operator_id then
    perform public.log_event('track_record.viewed', 'share:' || s.id, 'operator=' || s.operator_id);
  end if;

  select count(*) filter (where n > 1), count(*) filter (where n_conf > 1)
    into rep, rep_conf
    from (select count(*) as n, count(*) filter (where x.basis = 'both') as n_conf
            from public.track_record_loans(s.operator_id) x
           where x.investor_id is not null
           group by x.investor_id) g;
  select count(*) into differ from public.track_record_loans(s.operator_id) x where x.terms_match = false;

  return query
    select s.operator_id, l.basis,
           greatest(5000, (round(l.amount_pounds / 5000.0) * 5000))::integer,
           date_trunc('month', l.start_on)::date,
           date_trunc('month', l.due_on)::date,
           l.outcome, l.delay_reported, l.disputed,
           rep, rep_conf, differ
    from public.track_record_loans(s.operator_id) l
    order by l.start_on desc;
end;
$$;

-- 5. View counts without dates -----------------------------------------------
drop function if exists public.my_track_record_share_views();
create function public.my_track_record_share_views()
returns table (share_id uuid, views bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, count(a.*)
  from public.track_record_shares s
  left join public.audit_log a on a.action = 'track_record.viewed' and a.target = 'share:' || s.id
  where s.operator_id = auth.uid()
  group by s.id;
$$;

-- Privileges (the dropped functions lost theirs) ------------------------------
revoke all on function public.track_record_loans(uuid)        from public, anon, authenticated;
revoke all on function public.track_record_for_share(text)     from public, anon;
revoke all on function public.my_track_record_share_views()    from public, anon;
grant execute on function public.track_record_for_share(text)  to authenticated;
grant execute on function public.my_track_record_share_views() to authenticated;
grant execute on function public.track_record_loans(uuid)      to service_role;
