-- An operator's loan record, open to every approved investor who may see the operator.
--
-- Until now an investor saw it only through a link the operator chose to send, so
-- an operator could simply not send it. It is now part of the profile. There is no
-- switch to hide it: a delay, dispute or missed date must not be something an
-- operator can leave out. It shows no more than a link does: rounded amounts,
-- months, no lender, loan name or rate. Links still work as before.

/** The rows a link shows, for a caller that has already checked who is asking. */
create function public.rounded_track_record(p_operator_id uuid)
returns table (operator_id uuid, basis text, amount_pounds integer, start_month date, due_month date, outcome text, delay_reported boolean, disputed boolean,
               repeat_lenders integer, repeat_lenders_confirmed integer, terms_differ integer, dispute_settled boolean)
language sql
stable
security definer
set search_path = ''
as $$
  with l as (select * from public.track_record_loans(p_operator_id)),
  lenders as (select count(*) as n, count(*) filter (where l.basis = 'both') as n_both from l where l.investor_id is not null group by l.investor_id)
  select p_operator_id, l.basis, greatest(5000, (round(l.amount_pounds / 5000.0) * 5000))::integer, date_trunc('month', l.start_on)::date, date_trunc('month', l.due_on)::date,
         l.outcome, l.delay_reported, l.disputed,
         (select count(*) from lenders where n > 1)::integer, (select count(*) from lenders where n_both > 1)::integer, (select count(*) from l x where x.terms_match = false)::integer,
         l.dispute_settled
    from l order by l.start_on desc;
$$;

create function public.operator_loan_record(p_operator_id uuid)
returns table (operator_id uuid, basis text, amount_pounds integer, start_month date, due_month date, outcome text, delay_reported boolean, disputed boolean,
               repeat_lenders integer, repeat_lenders_confirmed integer, terms_differ integer, dispute_settled boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select r.* from public.rounded_track_record(p_operator_id) r
   where public.strong_session() and (p_operator_id = auth.uid() or public.can_discover(p_operator_id));
$$;

create function public.operator_past_loans(p_operator_id uuid)
returns table (operator_id uuid, amount_pounds integer, start_month date, due_month date, state text, result text)
language sql
stable
security definer
set search_path = ''
as $$
  select g.operator_id, greatest(5000, (round(r.amount_pounds / 5000.0) * 5000))::integer, date_trunc('month', r.start_on)::date, date_trunc('month', r.due_on)::date, r.state,
         -- Held back from everybody until the lender has answered: before they open their code we cannot tell who they are.
         case when p_operator_id = auth.uid() or r.inv_outcome is not null then r.result end
    from public.past_loan_groups g cross join lateral public.past_loan_results(g.id) r
   where g.operator_id = p_operator_id
     and public.strong_session() and (p_operator_id = auth.uid() or public.can_discover(p_operator_id))
   order by r.start_on desc;
$$;

/** Counts only, for lists and comparing. Problems count from every loan recorded, not only the ones both sides confirmed. */
create function public.record_counts(p_operator_id uuid)
returns table (loans integer, confirmed integer, on_time integer, late integer, overdue integer, disputed integer, delays integer, past_loans integer, past_not_repaid integer, past_late integer, past_waiting integer, settled integer)
language sql
stable
security definer
set search_path = ''
as $$
  select count(l.deal_id)::integer, count(*) filter (where l.basis = 'both')::integer,
         count(*) filter (where l.outcome = 'repaid_on_time' and l.basis = 'both')::integer,
         count(*) filter (where l.outcome = 'repaid_late')::integer,
         count(*) filter (where l.outcome = 'overdue')::integer,
         count(*) filter (where l.disputed)::integer,
         count(*) filter (where l.delay_reported)::integer,
         max(p.n)::integer, max(p.bad)::integer, max(p.late)::integer, max(p.waiting)::integer,
         count(*) filter (where l.dispute_settled)::integer
    from (select count(*) as n,
                 -- Either side saying so is enough. Until the lender answers, what the operator said is held back and counted as waiting.
                 count(*) filter (where r.inv_outcome is null) as waiting,
                 count(*) filter (where r.inv_outcome is not null and 'not_repaid' in (r.op_outcome, r.inv_outcome)) as bad,
                 count(*) filter (where r.inv_outcome is not null and r.op_outcome <> 'not_repaid' and r.inv_outcome <> 'not_repaid' and greatest(r.op_repaid_on, r.inv_repaid_on) > r.due_on) as late
            from public.past_loan_groups g cross join lateral public.past_loan_results(g.id) r
             where g.operator_id = p_operator_id) p
    left join public.track_record_loans(p_operator_id) l on true;
$$;

create function public.operator_records(p_ids uuid[])
returns table (id uuid, loans integer, confirmed integer, on_time integer, late integer, overdue integer, disputed integer, delays integer, past_loans integer, past_not_repaid integer, past_late integer, past_waiting integer, settled integer, reviews integer, rating numeric)
language sql
stable
security definer
set search_path = ''
as $$
  select o.id, c.*, v.n, v.average
    from (select distinct x.id from unnest(p_ids[1:100]) as x(id)) o
    cross join lateral public.record_counts(o.id) c
    cross join lateral (select count(*)::integer as n, round(avg(r.rating), 1) as average from public.operator_reviews(o.id) r) v
   where public.strong_session() and public.can_discover(o.id);
$$;

-- A link follows the same rule as the profile, or it would be a way round it.
do $$
declare
  src text := pg_get_functiondef('public.past_loans_for_share(text)'::regprocedure);
  find constant text := 'case when g.investor_id is distinct from (select public.member_uid()) or r.inv_outcome is not null then r.result end';
begin
  if (length(src) - length(replace(src, find, ''))) / length(find) <> 1 then raise exception 'past_loans_for_share() has changed'; end if;
  execute replace(src, find, 'case when g.operator_id = (select public.member_uid()) or r.inv_outcome is not null then r.result end');
end $$;

-- The same search with one more filter.
drop function public.search_operators(text, text[], text[], text, integer, uuid[]);
create function public.search_operators(p_q text default null, p_regions text[] default null, p_strategies text[] default null, p_sort text default 'name', p_page integer default 1, p_ids uuid[] default null,
                                        p_record text default null)
returns table (id uuid, full_name text, location text, company_name text, regions text[], strategies text[], open_projects integer, past_projects integer, saved_id uuid, total bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare me uuid := auth.uid(); q text := lower(btrim(coalesce(p_q, '')));
begin
  if not public.strong_session() or not public.has_role('investor') then return; end if;
  if p_sort is null or p_sort not in ('name', 'open', 'past') then raise exception 'that order cannot be used' using errcode = '22023'; end if;
  if p_record not in ('any', 'confirmed', 'repaid', 'no_problems') then raise exception 'that filter cannot be used' using errcode = '22023'; end if;
  return query
    with o as (
      select p.id, p.full_name, p.location, (select x.name from public.companies x where x.owner_id = p.id order by x.checked_at desc limit 1) as company_name
        from public.profiles p join public.member_roles r on r.user_id = p.id and r.role = 'operator'
       where p.id <> me and (p_ids is null or p.id = any (p_ids)) and public.can_discover(p.id)),
    work as (
      select o.id as owner, l.region, l.strategy, 1 as live, 0 as past from o join public.listings l on l.operator_id = o.id and l.status = 'published'
      union all
      select o.id, x.region, x.strategy, 0, 1 from o join public.past_projects x on x.operator_id = o.id and x.status = 'added'),
    facts as (
      select o.*, coalesce(array_agg(distinct w.region) filter (where w.region is not null), '{}') as rs, coalesce(array_agg(distinct w.strategy) filter (where w.strategy is not null), '{}') as ss,
             coalesce(sum(w.live), 0)::integer as n_live, coalesce(sum(w.past), 0)::integer as n_past
        from o left join work w on w.owner = o.id group by o.id, o.full_name, o.location, o.company_name)
    select x.id, x.full_name, x.location, x.company_name, x.rs, x.ss, x.n_live, x.n_past, s.id, count(*) over ()
      from facts x left join public.saved_items s on s.user_id = me and s.operator_id = x.id
     where (p_regions is null or cardinality(p_regions) = 0 or x.rs && p_regions)
       and (p_strategies is null or cardinality(p_strategies) = 0 or x.ss && p_strategies)
       and (q = '' or position(q in lower(concat_ws(' ', x.full_name, x.company_name, x.location))) > 0)
       and (coalesce(p_record, 'any') = 'any' or exists (
         select 1 from public.record_counts(x.id) c
          where case p_record
            when 'confirmed' then c.confirmed > 0
            when 'repaid' then c.on_time > 0
            -- Only for operators with something recorded, and nothing held back: neither an empty record nor an unanswered one is clean.
            else c.loans > 0 and c.late + c.overdue + c.disputed + c.settled + c.delays + c.past_not_repaid + c.past_late + c.past_waiting = 0 end))
     order by case p_sort when 'open' then -x.n_live when 'past' then -x.n_past end, x.full_name, x.id
     limit case when p_ids is null then 12 else 100 end offset case when p_ids is null then 12 * (greatest(1, least(coalesce(p_page, 1), 1000)) - 1) else 0 end;
end;
$$;

revoke all on function public.rounded_track_record(uuid), public.record_counts(uuid) from public, anon, authenticated;
revoke all on function public.operator_loan_record(uuid), public.operator_past_loans(uuid), public.operator_records(uuid[]), public.search_operators(text, text[], text[], text, integer, uuid[], text) from public, anon;
grant execute on function public.operator_loan_record(uuid), public.operator_past_loans(uuid), public.operator_records(uuid[]), public.search_operators(text, text[], text[], text, integer, uuid[], text) to authenticated;
