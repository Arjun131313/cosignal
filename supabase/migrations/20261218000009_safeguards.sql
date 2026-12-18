-- =============================================================================
-- Safeguards against made-up loans and related-party confirmations
-- (roadmap item 4, 18 December 2026).
--
-- A track record is only worth something if the two keys belong to two
-- independent people. This adds automatic checks that look for a possible
-- link between the two sides of a loan, or for a loan that looks implausible,
-- and a staff review of each one.
--
-- Checks (only from facts both sides can already see on the loan, so the
-- notice reveals nothing new about the other person; nothing new is
-- collected). An email-domain check was considered and left out until the
-- privacy assessment (DPIA): it would reveal the other side's email domain.
--   lender_is_officer     one side's name matches a current officer of a
--                         company the other side has linked (Companies House)
--   shared_surname        both sides' profile names end in the same surname
--   fast_repayment        the repayment step was confirmed by both less than
--                         30 days after the loan's start date
--
-- What a flag does:
--   * While a flag is under review, or once staff uphold it, the loan counts
--     as self-reported on the track record, not "confirmed by both".
--   * When staff clear every flag on a loan, it counts as confirmed by both
--     again (if the two sides' terms match).
--   * Both sides see that the loan is under review, but NOT which check
--     fired. A flagged loan cannot count as "repaid on time" either.
--   * Flags store only the kind of check. The detail staff see is worked out
--     when they open the queue, so no personal data is copied into a
--     permanent table.
--   * Flags and reviews are append-only. A review adds a row; it never edits
--     or deletes the flag. Nobody can remove a flag, and members cannot
--     write either table.
--
-- A flag is a prompt for a human to look, never a finding of wrongdoing.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Tables
-- -----------------------------------------------------------------------------
create table public.deal_integrity_flags (
  id          bigint generated always as identity primary key,
  deal_id     uuid not null references public.deals (id),
  kind        text not null check (kind in ('lender_is_officer', 'shared_surname', 'fast_repayment')),
  created_at  timestamptz not null default now(),
  constraint deal_integrity_flags_once unique (deal_id, kind)
);

comment on table public.deal_integrity_flags is
  'Automatic signals that the two sides of a loan may be linked, or that the loan looks implausible. Append-only. Written only by the check functions. Holds the kind only, no personal data. Staff (AAL2) read it; members see only the status of the loan.';

create table public.deal_integrity_reviews (
  id          bigint generated always as identity primary key,
  flag_id     bigint not null references public.deal_integrity_flags (id),
  reviewer_id uuid not null references public.profiles (id),
  outcome     text not null check (outcome in ('cleared', 'upheld')),
  reason      text not null check (char_length(btrim(reason)) between 5 and 1000),
  created_at  timestamptz not null default now()
);

create index deal_integrity_reviews_flag_idx on public.deal_integrity_reviews (flag_id, id);

comment on table public.deal_integrity_reviews is
  'Staff decisions on integrity flags. Append-only: a later review supersedes an earlier one, and both stay in the history.';

create trigger deal_integrity_flags_no_update_delete before update or delete on public.deal_integrity_flags
  for each row execute function public.append_only_block_changes();
create trigger deal_integrity_flags_no_truncate before truncate on public.deal_integrity_flags
  for each statement execute function public.append_only_block_changes();
create trigger deal_integrity_reviews_no_update_delete before update or delete on public.deal_integrity_reviews
  for each row execute function public.append_only_block_changes();
create trigger deal_integrity_reviews_no_truncate before truncate on public.deal_integrity_reviews
  for each statement execute function public.append_only_block_changes();

alter table public.deal_integrity_flags enable row level security;
alter table public.deal_integrity_reviews enable row level security;

-- Staff with two-step sign-in may read both tables. Members read nothing
-- directly; they use deal_integrity_status() below. Nobody writes directly.
create policy deal_integrity_flags_select_staff on public.deal_integrity_flags
  for select to authenticated using ((select public.is_staff_aal2()));
create policy deal_integrity_reviews_select_staff on public.deal_integrity_reviews
  for select to authenticated using ((select public.is_staff_aal2()));

revoke all on public.deal_integrity_flags from anon, authenticated, service_role;
revoke all on public.deal_integrity_reviews from anon, authenticated, service_role;
grant select on public.deal_integrity_flags to authenticated;
grant select on public.deal_integrity_reviews to authenticated;

-- -----------------------------------------------------------------------------
-- Helpers
-- -----------------------------------------------------------------------------
-- Name tokens, lower case, punctuation removed, sorted: "OPERATOR, Olivia" and
-- "Olivia Operator" both become {olivia,operator}.
create or replace function public.name_tokens(p_name text)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select coalesce(array_agg(t order by t), '{}')
  from unnest(regexp_split_to_array(lower(regexp_replace(regexp_replace(coalesce(p_name, ''), '[(][^)]*[)]', ' ', 'g'), '[^[:alpha:][:space:]-]', ' ', 'g')), '[[:space:]]+')) t
  where char_length(t) >= 2;
$$;

-- The last word of a profile name, if it has at least two words. Anything in
-- brackets is ignored ("Ivy Investor (test)" -> "investor").
create or replace function public.surname_of(p_name text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  words text[] := regexp_split_to_array(btrim(regexp_replace(regexp_replace(lower(coalesce(p_name, '')), '[(][^)]*[)]', ' ', 'g'), '[^[:alpha:][:space:]-]', ' ', 'g')), '[[:space:]]+');
begin
  if coalesce(array_length(words, 1), 0) < 2 or char_length(words[array_length(words, 1)]) < 2 then
    return null;
  end if;
  return words[array_length(words, 1)];
end;
$$;

create or replace function public.add_integrity_flag(p_deal_id uuid, p_kind text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.deal_integrity_flags (deal_id, kind)
  values (p_deal_id, p_kind)
  on conflict on constraint deal_integrity_flags_once do nothing;
$$;

-- Run the link checks for one active deal. Idempotent (each kind at most once).
create or replace function public.check_deal_links(p_deal_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.deals%rowtype;
  op_name text; inv_name text;
  officer record;
begin
  select * into d from public.deals where id = p_deal_id;
  if not found or d.status <> 'active' then return; end if;

  select full_name into op_name from public.profiles where id = d.operator_id;
  select full_name into inv_name from public.profiles where id = d.investor_id;

  -- One side is a current officer of a company the other side has linked.
  for officer in
    select o.name, c.owner_id
    from public.company_officers o
    join public.companies c on c.id = o.company_id
    where c.owner_id in (d.operator_id, d.investor_id)
      and o.resigned_on is null
  loop
    -- Every word of the profile name appears in the officer's name (Companies
    -- House often adds middle names), and the profile name has two or more words.
    if (officer.owner_id = d.operator_id and cardinality(public.name_tokens(inv_name)) >= 2 and public.name_tokens(inv_name) <@ public.name_tokens(officer.name))
       or (officer.owner_id = d.investor_id and cardinality(public.name_tokens(op_name)) >= 2 and public.name_tokens(op_name) <@ public.name_tokens(officer.name)) then
      perform public.add_integrity_flag(d.id, 'lender_is_officer');
    end if;
  end loop;

  if public.surname_of(op_name) is not null and public.surname_of(op_name) = public.surname_of(inv_name) then
    perform public.add_integrity_flag(d.id, 'shared_surname');
  end if;

end;
$$;

-- Repayment step (pos 9) confirmed by both less than 30 days after the start
-- date in the operator's terms.
create or replace function public.check_fast_repayment(p_milestone_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.deal_milestones%rowtype;
  start_on date;
begin
  select * into m from public.deal_milestones where id = p_milestone_id;
  if not found or m.pos <> 9 then return; end if;
  if public.milestone_status(m.id) not in ('both', 'evidence') then return; end if;
  select t.start_on into start_on from public.deal_terms t
   where t.deal_id = m.deal_id and t.party = 'operator' order by t.id desc limit 1;
  if start_on is not null and current_date < start_on + 30 then
    perform public.add_integrity_flag(m.deal_id, 'fast_repayment');
  end if;
end;
$$;

-- Triggers: link checks when a loan becomes active, repayment check after
-- each milestone event.
create or replace function public.deals_after_activate()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'active' and old.status is distinct from 'active' then
    perform public.check_deal_links(new.id);
  end if;
  return null;
end;
$$;

create trigger deals_integrity_checks after update of status on public.deals
  for each row execute function public.deals_after_activate();

create or replace function public.milestone_events_after_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.kind = 'confirm' then
    perform public.check_fast_repayment(new.milestone_id);
  end if;
  return null;
end;
$$;

create trigger milestone_events_integrity_checks after insert on public.milestone_events
  for each row execute function public.milestone_events_after_insert();

-- Changing a name after a loan is active, or re-recording its terms, must not
-- dodge the checks: run them again.
create or replace function public.profiles_after_rename()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.full_name is distinct from old.full_name then
    perform public.check_deal_links(d.id) from public.deals d
     where d.status = 'active' and new.id in (d.operator_id, d.investor_id);
  end if;
  return null;
end;
$$;

create trigger profiles_integrity_checks after update of full_name on public.profiles
  for each row execute function public.profiles_after_rename();

create or replace function public.deal_terms_after_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.check_fast_repayment(m.id) from public.deal_milestones m
   where m.deal_id = new.deal_id and m.pos = 9;
  return null;
end;
$$;

create trigger deal_terms_integrity_checks after insert on public.deal_terms
  for each row execute function public.deal_terms_after_insert();

-- -----------------------------------------------------------------------------
-- Status of a loan's flags: 'clear', 'under_review' or 'upheld'.
--   upheld        staff upheld at least one flag (latest review)
--   under_review  at least one flag has no review yet
--   clear         no flags, or every flag's latest review cleared it
-- -----------------------------------------------------------------------------
create or replace function public.integrity_status(p_deal_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  with latest as (
    select f.id, (select r.outcome from public.deal_integrity_reviews r where r.flag_id = f.id order by r.id desc limit 1) as outcome
    from public.deal_integrity_flags f where f.deal_id = p_deal_id
  )
  select case
    when exists (select 1 from latest where outcome = 'upheld') then 'upheld'
    when exists (select 1 from latest where outcome is null) then 'under_review'
    else 'clear'
  end;
$$;

-- What a party to the loan (or staff) may know: the status only.
create or replace function public.deal_integrity_status(p_deal_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (public.is_deal_party(p_deal_id) or public.is_staff_aal2()) then
    raise exception 'not a party to this loan record' using errcode = '42501';
  end if;
  return public.integrity_status(p_deal_id);
end;
$$;

-- Staff decision on one flag. Needs two-step sign-in; always logged.
create or replace function public.review_integrity_flag(p_flag_id bigint, p_outcome text, p_reason text)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  f public.deal_integrity_flags%rowtype;
  new_id bigint;
begin
  if not public.is_staff_aal2() then
    raise exception 'staff with two-step sign-in only' using errcode = '42501';
  end if;
  if p_outcome not in ('cleared', 'upheld') then
    raise exception 'outcome must be cleared or upheld' using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(p_reason, ''))) not between 5 and 1000 then
    raise exception 'please give a reason (5 to 1,000 characters)' using errcode = '22023';
  end if;
  select * into f from public.deal_integrity_flags where id = p_flag_id;
  if not found then raise exception 'flag not found' using errcode = 'P0002'; end if;

  insert into public.deal_integrity_reviews (flag_id, reviewer_id, outcome, reason)
  values (f.id, me, p_outcome, btrim(p_reason))
  returning id into new_id;

  perform public.log_event('integrity.' || p_outcome, 'deal:' || f.deal_id, 'flag=' || f.id || ' kind=' || f.kind);
  return new_id;
end;
$$;

-- Staff queue: every flag with its latest review.
create or replace function public.integrity_queue()
returns table (
  flag_id bigint, deal_id uuid, deal_title text, kind text, staff_note text, flagged_at timestamptz,
  outcome text, reason text, reviewed_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_staff_aal2() then
    raise exception 'staff with two-step sign-in only' using errcode = '42501';
  end if;
  return query
    select f.id, f.deal_id, d.title, f.kind,
           case f.kind
             when 'shared_surname' then
               'Both profile names end in "' || coalesce(public.surname_of((select p.full_name from public.profiles p where p.id = d.operator_id)), '?') || '" (as the profiles read now).'
             when 'lender_is_officer' then
               'Company or companies to look at: ' || coalesce((select string_agg(distinct c.company_number, ', ') from public.companies c
                 where c.owner_id in (d.operator_id, d.investor_id)), 'none linked any more') || '.'
             when 'fast_repayment' then
               'Recorded start date ' || coalesce((select t.start_on::text from public.deal_terms t where t.deal_id = d.id and t.party = 'operator' order by t.id desc limit 1), '?') || '.'
           end,
           f.created_at, r.outcome, r.reason, r.created_at
    from public.deal_integrity_flags f
    join public.deals d on d.id = f.deal_id
    left join lateral (
      select x.outcome, x.reason, x.created_at from public.deal_integrity_reviews x
      where x.flag_id = f.id order by x.id desc limit 1
    ) r on true
    order by (r.outcome is null) desc, f.created_at desc;
end;
$$;

-- -----------------------------------------------------------------------------
-- Track record: a loan with an open or upheld flag is not "confirmed by both".
-- Same as 20261218000008 except the basis line.
-- -----------------------------------------------------------------------------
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
  , c as (select l.*, public.integrity_status(l.id) = 'clear' as clear from l)
  select l.id,
         l.title,
         case when l.status = 'active' and l.terms_match and l.clear then 'both' else 'self_reported' end,
         l.amount_pounds,
         l.start_on,
         (l.start_on + make_interval(months => l.term_months))::date,
         l.terms_match,
         -- A flagged loan can be "repaid", never "repaid on time".
         public.repayment_outcome(l.repay_milestone, (l.start_on + make_interval(months => l.term_months))::date, l.terms_match and l.clear),
         exists (select 1 from public.milestone_events e where e.deal_id = l.id and e.kind = 'delay'),
         exists (select 1 from public.deal_milestones m where m.deal_id = l.id and public.milestone_status(m.id) = 'disputed'),
         l.investor_id
  from c l;
$$;

-- Check loans that are already active.
select public.check_deal_links(id) from public.deals where status = 'active';

-- -----------------------------------------------------------------------------
-- Grants: internal helpers are not callable through the API.
-- -----------------------------------------------------------------------------
revoke all on function public.name_tokens(text)                         from public, anon, authenticated;
revoke all on function public.surname_of(text)                          from public, anon, authenticated;
revoke all on function public.add_integrity_flag(uuid, text)      from public, anon, authenticated, service_role;
revoke all on function public.check_deal_links(uuid)                    from public, anon, authenticated, service_role;
revoke all on function public.check_fast_repayment(uuid)                from public, anon, authenticated, service_role;
revoke all on function public.deals_after_activate()                    from public, anon, authenticated, service_role;
revoke all on function public.milestone_events_after_insert()           from public, anon, authenticated, service_role;
revoke all on function public.profiles_after_rename()                   from public, anon, authenticated, service_role;
revoke all on function public.deal_terms_after_insert()                 from public, anon, authenticated, service_role;
revoke all on function public.integrity_status(uuid)                    from public, anon, authenticated;
revoke all on function public.track_record_loans(uuid)                  from public, anon, authenticated;
grant execute on function public.track_record_loans(uuid)               to service_role;
revoke all on function public.deal_integrity_status(uuid)               from public, anon;
revoke all on function public.review_integrity_flag(bigint, text, text) from public, anon;
revoke all on function public.integrity_queue()                         from public, anon;
grant execute on function public.deal_integrity_status(uuid)            to authenticated;
grant execute on function public.review_integrity_flag(bigint, text, text) to authenticated;
grant execute on function public.integrity_queue()                      to authenticated;
