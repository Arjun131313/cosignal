-- =============================================================================
-- "Repaid on time" only when both sides' confirmations say so (review,
-- 18 December 2026).
--
-- Before: a loan counted as repaid on time whenever both sides confirmed the
-- repayment step and nobody reported a delay, even if they confirmed months
-- after the due date. Now:
--   repaid_on_time  both confirmed the repayment step, the later of the two
--                   confirmations is on or before the due date, the two sides'
--                   terms match, and no delay was reported
--   repaid_late     both confirmed it and a delay was reported on that step
--   repaid          both confirmed it, but the timing is not confirmed (it was
--                   confirmed after the due date, or the terms differ). Shown
--                   neutrally: neither side has said it was late.
-- Used by the track record and by the repayment tools.
-- =============================================================================

create or replace function public.repayment_outcome(p_repay_milestone uuid, p_due date, p_terms_match boolean)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  with s as (select public.milestone_status(p_repay_milestone) as status),
  e as (
    select bool_or(kind = 'delay') as delayed,
           -- When the second key turned: each side's latest confirmation, the later of the two.
           greatest(max(created_at) filter (where kind = 'confirm' and party = 'operator'),
                    max(created_at) filter (where kind = 'confirm' and party = 'investor')) as confirmed_at
    from public.milestone_events where milestone_id = p_repay_milestone
  )
  select case
    when s.status in ('both', 'evidence') and coalesce(e.delayed, false) then 'repaid_late'
    when s.status in ('both', 'evidence') and p_terms_match is true and (e.confirmed_at at time zone 'Europe/London')::date <= p_due then 'repaid_on_time'
    when s.status in ('both', 'evidence') then 'repaid'
    when p_due < current_date then 'overdue'
    else 'outstanding'
  end
  from s, e;
$$;

revoke all on function public.repayment_outcome(uuid, date, boolean) from public, anon, authenticated;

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
    select d.id, d.title, d.status, d.investor_id, op.amount_pounds, op.start_on, op.term_months,
           case when d.status = 'active' then
             (inv.amount_pounds, inv.term_months, inv.start_on) is not distinct from (op.amount_pounds, op.term_months, op.start_on)
           end as terms_match,
           r.milestone_id as repay_milestone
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
         public.repayment_outcome(l.repay_milestone, (l.start_on + make_interval(months => l.term_months))::date, l.terms_match),
         exists (select 1 from public.milestone_events e where e.deal_id = l.id and e.kind = 'delay'),
         exists (select 1 from public.deal_milestones m where m.deal_id = l.id and public.milestone_status(m.id) = 'disputed'),
         l.investor_id
  from l;
$$;

create or replace function public.my_repayments()
returns table (
  deal_id uuid, title text, my_side text, deal_status text,
  amount_pounds integer, start_on date, due_on date, terms_match boolean,
  outcome text, next_step_pos smallint, next_step_title text, next_step_status text,
  delay_reported boolean, disputed boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (select auth.uid() as id),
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
$$;


revoke all on function public.track_record_loans(uuid) from public, anon, authenticated;
grant execute on function public.track_record_loans(uuid) to service_role;
revoke all on function public.my_repayments() from public, anon;
grant execute on function public.my_repayments() to authenticated;
