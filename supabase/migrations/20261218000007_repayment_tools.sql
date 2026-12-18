-- =============================================================================
-- Stage 3b: repayment tools for both sides of a loan.
--
--   my_repayments()        every loan I am a party to, with the due date from
--                          MY latest terms, the repayment outcome, and the next
--                          step that is not yet confirmed by both.
--   my_monthly_report(m)   what was recorded on my loans in one calendar month,
--                          for the monthly lender report.
--
-- Rules
--   * Read-only. Nothing here moves money, sends reminders or changes a loan.
--   * Each side sees only loans they are a party to, and only what the loan
--     page already shows them. No interest rates are returned.
--   * Outcome uses the same rules as the track record: repaid only when both
--     confirm "Capital and interest repaid" (step 9).
-- =============================================================================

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
    select m.deal_id, m.pos, m.title, public.milestone_status(m.id) as status,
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
         case
           when r.status in ('both', 'evidence') and r.delayed then 'repaid_late'
           when r.status in ('both', 'evidence') then 'repaid_on_time'
           when (mine.start_on + make_interval(months => mine.term_months))::date < current_date then 'overdue'
           else 'outstanding'
         end,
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

create or replace function public.my_monthly_report(p_month date)
returns table (
  deal_id uuid, title text, my_side text, step_pos smallint, step_title text,
  party text, kind text, note text, recorded_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select d.id, d.title,
         case when d.operator_id = auth.uid() then 'operator' else 'investor' end,
         m.pos, m.title, e.party, e.kind, e.note, e.created_at
  from public.milestone_events e
  join public.deal_milestones m on m.id = e.milestone_id
  join public.deals d on d.id = e.deal_id
  where auth.uid() is not null
    and (d.operator_id = auth.uid() or d.investor_id = auth.uid())
    and d.status = 'active'
    and e.created_at >= date_trunc('month', p_month)
    and e.created_at <  date_trunc('month', p_month) + interval '1 month'
  order by d.title, e.created_at, e.id;
$$;

revoke all on function public.my_repayments()            from public, anon;
revoke all on function public.my_monthly_report(date)    from public, anon;
grant execute on function public.my_repayments()         to authenticated;
grant execute on function public.my_monthly_report(date) to authenticated;
