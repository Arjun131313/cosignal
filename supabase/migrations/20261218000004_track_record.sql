-- =============================================================================
-- Stage 3a: an operator's track record, built ONLY from loan records.
--
-- Rules
--   * Nothing here can be typed in separately: every figure comes from deals,
--     deal_terms and milestone_events, so it carries the same two-key rules.
--   * Each loan is labelled by how we know about it:
--       both           the lender accepted the record (two keys)
--       self_reported  the operator recorded it and no lender has accepted it
--   * Viewers never see lenders (not even an alias), interest rates, loan
--     titles (free text that could name people or streets), exact amounts or
--     exact dates. Amounts are rounded to the nearest £5,000 and dates to the
--     month. The operator sees their own titles and exact figures.
--   * Share links open for signed-in members only (founder's decision,
--     18 December 2026) until a written legal assessment says otherwise.
--   * Links can be turned off but never deleted, and every view is logged.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- track_record_shares: links an operator has created
-- -----------------------------------------------------------------------------
create table public.track_record_shares (
  id          uuid primary key default gen_random_uuid(),
  operator_id uuid not null references public.profiles (id),
  token_hash  text not null unique,
  label       text not null check (char_length(btrim(label)) between 1 and 80),
  created_at  timestamptz not null default now(),
  revoked_at  timestamptz
);

create index track_record_shares_operator_idx on public.track_record_shares (operator_id);

comment on table public.track_record_shares is
  'Links an operator created to share their track record with signed-in members. Written only through create_track_record_share / revoke_track_record_share. Never deleted.';

-- A link can only be turned off, once. Nothing else may change and nothing is deleted.
create or replace function public.track_record_shares_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'share links are kept for the record; turn them off instead' using errcode = '42501';
  end if;
  if new.id <> old.id or new.operator_id <> old.operator_id or new.token_hash <> old.token_hash
     or new.label <> old.label or new.created_at <> old.created_at
     or old.revoked_at is not null or new.revoked_at is null then
    raise exception 'a share link can only be turned off' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger track_record_shares_guard
  before update or delete on public.track_record_shares
  for each row execute function public.track_record_shares_guard();

create trigger track_record_shares_no_truncate
  before truncate on public.track_record_shares
  for each statement execute function public.append_only_block_changes();

alter table public.track_record_shares enable row level security;

create policy track_record_shares_select_own on public.track_record_shares
  for select to authenticated
  using (operator_id = (select auth.uid()));

revoke all on public.track_record_shares from public, anon, authenticated;
grant select (id, operator_id, label, created_at, revoked_at) on public.track_record_shares to authenticated;
grant select, update on public.track_record_shares to service_role;

-- -----------------------------------------------------------------------------
-- track_record_loans: one row per loan on an operator's record (internal)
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
    select m.deal_id, public.milestone_status(m.id) as status,
           exists (select 1 from public.milestone_events e where e.milestone_id = m.id and e.kind = 'delay') as late
    from public.deal_milestones m join d on d.id = m.deal_id
    where m.pos = 9
  )
  select d.id,
         d.title,
         case when d.status = 'active' then 'both' else 'self_reported' end,
         op.amount_pounds,
         op.start_on,
         (op.start_on + make_interval(months => op.term_months))::date,
         case when d.status = 'active' then
           (inv.amount_pounds, inv.term_months, inv.start_on) is not distinct from (op.amount_pounds, op.term_months, op.start_on)
         end,
         case
           when r.status in ('both', 'evidence') and r.late then 'repaid_late'
           when r.status in ('both', 'evidence') then 'repaid_on_time'
           when (op.start_on + make_interval(months => op.term_months))::date < current_date then 'overdue'
           else 'outstanding'
         end,
         exists (select 1 from public.milestone_events e where e.deal_id = d.id and e.kind = 'delay'),
         exists (select 1 from public.deal_milestones m where m.deal_id = d.id and public.milestone_status(m.id) = 'disputed'),
         d.investor_id
  from d
  join t op on op.deal_id = d.id and op.party = 'operator'
  left join t inv on inv.deal_id = d.id and inv.party = 'investor'
  left join repay r on r.deal_id = d.id;
$$;

comment on function public.track_record_loans(uuid) is
  'Internal: every loan on an operator''s record with how we know about it. Not callable by members; use my_track_record() or track_record_for_share().';

-- -----------------------------------------------------------------------------
-- What the operator sees: exact figures and their own titles. No lender.
-- -----------------------------------------------------------------------------
create or replace function public.my_track_record()
returns table (
  deal_id uuid, title text, basis text, amount_pounds integer, start_on date, due_on date,
  terms_match boolean, outcome text, delay_reported boolean, disputed boolean, lender_ref integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select l.deal_id, l.title, l.basis, l.amount_pounds, l.start_on, l.due_on, l.terms_match, l.outcome,
         l.delay_reported, l.disputed,
         -- Same number for the same lender, so repeat lenders can be counted
         -- without saying who they are. Null for self-reported loans.
         case when l.investor_id is not null then dense_rank() over (order by l.investor_id)::integer end
  from public.track_record_loans(auth.uid()) l
  where auth.uid() is not null
  order by l.start_on desc;
$$;

-- -----------------------------------------------------------------------------
-- What a viewer sees through a link: rounded, no titles, no lender.
-- -----------------------------------------------------------------------------
create or replace function public.track_record_for_share(p_token text)
returns table (
  operator_id uuid, basis text, amount_pounds integer, start_month date, due_month date,
  terms_match boolean, outcome text, delay_reported boolean, disputed boolean, lender_ref integer
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  s public.track_record_shares%rowtype;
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
  return query
    select s.operator_id, l.basis,
           (round(l.amount_pounds / 5000.0) * 5000)::integer,
           date_trunc('month', l.start_on)::date,
           date_trunc('month', l.due_on)::date,
           l.terms_match, l.outcome, l.delay_reported, l.disputed,
           case when l.investor_id is not null then (dense_rank() over (order by l.investor_id))::integer end
    from public.track_record_loans(s.operator_id) l
    order by l.start_on desc;
end;
$$;

-- -----------------------------------------------------------------------------
-- Creating and turning off links
-- -----------------------------------------------------------------------------
create or replace function public.create_track_record_share(p_label text)
returns table (share_id uuid, token text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  tok text;
  new_id uuid;
begin
  if me is null then raise exception 'sign in required' using errcode = '42501'; end if;
  if not exists (select 1 from public.member_roles m where m.user_id = me and m.role = 'operator') then
    raise exception 'only operators can share a track record' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_label, ''))) not between 1 and 80 then
    raise exception 'label must be 1 to 80 characters' using errcode = '22023';
  end if;
  if (select count(*) from public.track_record_shares where operator_id = me and revoked_at is null) >= 20 then
    raise exception 'you can have up to 20 links switched on; turn one off first' using errcode = '22023';
  end if;
  -- 128 bits from two random UUIDs, as 32 hex characters.
  tok := upper(md5(gen_random_uuid()::text || gen_random_uuid()::text));
  insert into public.track_record_shares (operator_id, token_hash, label)
  values (me, encode(sha256(convert_to(tok, 'UTF8')), 'hex'), btrim(p_label))
  returning id into new_id;
  perform public.log_event('track_record.share_created', 'share:' || new_id, null);
  return query select new_id, tok;
end;
$$;

create or replace function public.revoke_track_record_share(p_share_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'sign in required' using errcode = '42501'; end if;
  update public.track_record_shares set revoked_at = now()
   where id = p_share_id and operator_id = me and revoked_at is null;
  if not found then
    raise exception 'link not found or already turned off' using errcode = 'P0002';
  end if;
  perform public.log_event('track_record.share_revoked', 'share:' || p_share_id, null);
end;
$$;

-- How many times each of my links has been opened by someone else.
create or replace function public.my_track_record_share_views()
returns table (share_id uuid, views bigint, last_viewed_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, count(a.*), max(a.created_at)
  from public.track_record_shares s
  left join public.audit_log a on a.action = 'track_record.viewed' and a.target = 'share:' || s.id
  where s.operator_id = auth.uid()
  group by s.id;
$$;

-- -----------------------------------------------------------------------------
-- Privileges
-- -----------------------------------------------------------------------------
revoke all on function public.track_record_shares_guard()          from public, anon, authenticated;
revoke all on function public.track_record_loans(uuid)             from public, anon, authenticated;
revoke all on function public.my_track_record()                     from public, anon;
revoke all on function public.track_record_for_share(text)          from public, anon;
revoke all on function public.create_track_record_share(text)       from public, anon;
revoke all on function public.revoke_track_record_share(uuid)       from public, anon;
revoke all on function public.my_track_record_share_views()         from public, anon;
grant execute on function public.my_track_record()                  to authenticated;
grant execute on function public.track_record_for_share(text)       to authenticated;
grant execute on function public.create_track_record_share(text)    to authenticated;
grant execute on function public.revoke_track_record_share(uuid)    to authenticated;
grant execute on function public.my_track_record_share_views()      to authenticated;
grant execute on function public.track_record_loans(uuid)           to service_role;
