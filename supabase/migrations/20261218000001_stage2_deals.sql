-- =============================================================================
-- Cosignal: MVP stage 2 – loan records, two-key milestones and messaging
-- =============================================================================
-- An operator and an investor who have already agreed a loan privately record
-- it here so that both of them, and later other members, can see a verified
-- history. Cosignal never holds or moves money, never sets terms and never
-- signs anything: every row below is a record of what the two parties say.
--
-- How a record starts:
--   1. One party calls create_deal(): they say which side they are on and
--      record the terms as THEY understand them. They get a one-time invite
--      code (shown once, stored only as a SHA-256 hash).
--   2. They pass the code to the other party privately.
--   3. The other party calls accept_deal_invite() and records the terms as
--      THEY understand them. If the two sets of terms differ, the record
--      shows "Terms differ" until one side corrects theirs.
--
-- Two keys: every milestone is complete only when BOTH parties confirm it.
-- If either party disputes, the milestone shows as Disputed, whatever the
-- other says.
--
-- Negative history is permanent: milestone events and messages are
-- append-only for everyone (members, staff, server code and the table owner).
-- Deals cannot be deleted once accepted. Nothing can hide a delay or dispute.
--
-- Security model, as in stage 1:
--   * RLS on every table; anon gets nothing.
--   * Members read only deals they are a party to (staff read deals, terms,
--     milestones and events to handle disputes, but NOT private messages).
--   * Every write except sending a message goes through a SECURITY DEFINER
--     function that checks who is calling and which side they are on, so a
--     member can never act as the other party.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- deals: one privately agreed loan between one operator and one investor
-- -----------------------------------------------------------------------------
create table public.deals (
  id                 uuid primary key default gen_random_uuid(),
  title              text not null check (char_length(btrim(title)) between 3 and 120),
  created_by         uuid not null references public.profiles (id),
  creator_side       text not null check (creator_side in ('operator', 'investor')),
  operator_id        uuid references public.profiles (id),
  investor_id        uuid references public.profiles (id),
  status             text not null default 'invited' check (status in ('invited', 'active', 'withdrawn')),
  invite_code_hash   text,
  invite_expires_at  timestamptz,
  created_at         timestamptz not null default now(),
  accepted_at        timestamptz,
  constraint deals_parties_differ check (operator_id is distinct from investor_id),
  constraint deals_creator_on_side check (
    (creator_side = 'operator' and operator_id = created_by) or
    (creator_side = 'investor' and investor_id = created_by)
  ),
  constraint deals_active_has_both check (status <> 'active' or (operator_id is not null and investor_id is not null))
);

create index deals_operator_id_idx on public.deals (operator_id);
create index deals_investor_id_idx on public.deals (investor_id);
create unique index deals_invite_code_hash_idx on public.deals (invite_code_hash) where invite_code_hash is not null;

comment on table public.deals is
  'A privately agreed loan between one operator and one investor, recorded by them. Never deleted once accepted. Written only through create_deal / accept_deal_invite / withdraw_deal_invite.';

-- Deals can change only in the ways the functions below allow. Nobody, not
-- even server code, may delete an accepted deal or move it backwards.
create or replace function public.deals_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if old.status = 'active' then
      raise exception 'an accepted loan record cannot be deleted' using errcode = '42501';
    end if;
    return old;
  end if;
  if new.id <> old.id or new.created_by <> old.created_by or new.creator_side <> old.creator_side
     or new.created_at <> old.created_at then
    raise exception 'deal identity cannot be changed' using errcode = '42501';
  end if;
  if old.status = 'active' and (
       new.status <> 'active'
       or new.operator_id is distinct from old.operator_id
       or new.investor_id is distinct from old.investor_id
       or new.title <> old.title
       or new.accepted_at is distinct from old.accepted_at) then
    raise exception 'an accepted loan record cannot be changed' using errcode = '42501';
  end if;
  if old.status = 'withdrawn' then
    raise exception 'a withdrawn invite cannot be changed' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger deals_guard
  before update or delete on public.deals
  for each row execute function public.deals_guard();

-- -----------------------------------------------------------------------------
-- deal_terms: each party's own record of the agreed terms (append-only;
-- the latest row per party is current, earlier rows are the history)
-- -----------------------------------------------------------------------------
create table public.deal_terms (
  id            bigint generated always as identity primary key,
  deal_id       uuid not null references public.deals (id),
  party         text not null check (party in ('operator', 'investor')),
  recorded_by   uuid not null references public.profiles (id),
  amount_pounds integer not null check (amount_pounds between 1 and 100000000),
  rate_pct      numeric(5, 2) not null check (rate_pct >= 0 and rate_pct <= 100),
  term_months   integer not null check (term_months between 1 and 600),
  start_on      date not null,
  created_at    timestamptz not null default now()
);

create index deal_terms_deal_id_idx on public.deal_terms (deal_id, party, id desc);

comment on table public.deal_terms is
  'Terms as each party recorded them. Append-only: a correction adds a row. Cosignal does not set, suggest or check terms; it only shows whether the two records match.';

-- -----------------------------------------------------------------------------
-- deal_milestones: the fixed checklist for each deal
-- -----------------------------------------------------------------------------
create table public.deal_milestones (
  id        uuid primary key default gen_random_uuid(),
  deal_id   uuid not null references public.deals (id),
  pos       smallint not null check (pos between 1 and 20),
  title     text not null,
  unique (deal_id, pos)
);

comment on table public.deal_milestones is
  'The standard milestones for a deal, created with it. Their status is worked out from milestone_events by milestone_status().';

-- The standard list, in order. Kept in one place so the app and tests agree.
create or replace function public.standard_milestones()
returns table (pos smallint, title text)
language sql
immutable
set search_path = ''
as $$
  select * from (values
    (1::smallint,  'Introduction completed'),
    (2::smallint,  'Independent due diligence completed'),
    (3::smallint,  'Loan terms privately agreed'),
    (4::smallint,  'External legal agreements signed'),
    (5::smallint,  'Funds transferred independently'),
    (6::smallint,  'Property project started'),
    (7::smallint,  'Building works milestones reached'),
    (8::smallint,  'Property project completed'),
    (9::smallint,  'Capital and interest repaid'),
    (10::smallint, 'Reviews exchanged')
  ) as m(pos, title);
$$;

-- -----------------------------------------------------------------------------
-- milestone_events: the append-only history behind every milestone
-- -----------------------------------------------------------------------------
--   confirm  – "this has happened" (one of the two keys)
--   dispute  – "I do not agree" (needs a reason); makes the milestone Disputed
--   delay    – "this is late" (needs a reason); stays in the history for good
--   evidence – a description of evidence each party holds outside Cosignal
--              (for example "solicitor's completion statement, 3 March 2027").
--              We never store the documents themselves.
--   cancel   – "this milestone no longer applies" (needs a reason). Cancelled
--              only when BOTH parties cancel; never possible once both have
--              confirmed.
create table public.milestone_events (
  id           bigint generated always as identity primary key,
  milestone_id uuid not null references public.deal_milestones (id),
  deal_id      uuid not null references public.deals (id),
  actor_id     uuid not null references public.profiles (id),
  party        text not null check (party in ('operator', 'investor')),
  kind         text not null check (kind in ('confirm', 'dispute', 'delay', 'evidence', 'cancel')),
  note         text check (note is null or char_length(note) <= 1000),
  created_at   timestamptz not null default now()
);

create index milestone_events_milestone_idx on public.milestone_events (milestone_id, id);
create index milestone_events_deal_idx on public.milestone_events (deal_id, id);

comment on table public.milestone_events is
  'Append-only history of confirmations, disputes, delays, evidence notes and cancellations. Rows are added only through record_milestone_event(); updates, deletes and truncation are blocked for everyone.';

-- -----------------------------------------------------------------------------
-- deal_messages: private messages between the two parties
-- -----------------------------------------------------------------------------
create table public.deal_messages (
  id         bigint generated always as identity primary key,
  deal_id    uuid not null references public.deals (id),
  sender_id  uuid not null references public.profiles (id),
  body       text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index deal_messages_deal_idx on public.deal_messages (deal_id, id);

comment on table public.deal_messages is
  'Private messages between the two parties to a deal. Readable by those two people only (not staff). Append-only, so neither side can rewrite the conversation.';

-- -----------------------------------------------------------------------------
-- Append-only guards (same pattern as audit_log)
-- -----------------------------------------------------------------------------
create or replace function public.append_only_block_changes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception '% is append-only (% blocked)', tg_table_name, tg_op using errcode = '42501';
end;
$$;

create trigger deal_terms_no_update_delete before update or delete on public.deal_terms
  for each row execute function public.append_only_block_changes();
create trigger deal_terms_no_truncate before truncate on public.deal_terms
  for each statement execute function public.append_only_block_changes();

create trigger deal_milestones_no_update_delete before update or delete on public.deal_milestones
  for each row execute function public.append_only_block_changes();
create trigger deal_milestones_no_truncate before truncate on public.deal_milestones
  for each statement execute function public.append_only_block_changes();

create trigger milestone_events_no_update_delete before update or delete on public.milestone_events
  for each row execute function public.append_only_block_changes();
create trigger milestone_events_no_truncate before truncate on public.milestone_events
  for each statement execute function public.append_only_block_changes();

create trigger deal_messages_no_update_delete before update or delete on public.deal_messages
  for each row execute function public.append_only_block_changes();
create trigger deal_messages_no_truncate before truncate on public.deal_messages
  for each statement execute function public.append_only_block_changes();

create trigger deals_no_truncate before truncate on public.deals
  for each statement execute function public.append_only_block_changes();

-- -----------------------------------------------------------------------------
-- Helpers
-- -----------------------------------------------------------------------------
-- Which side the signed-in member is on in a deal ('operator', 'investor' or
-- null). SECURITY DEFINER so policies can call it without recursing into RLS.
create or replace function public.deal_side(p_deal_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when d.operator_id = auth.uid() then 'operator'
    when d.investor_id = auth.uid() then 'investor'
  end
  from public.deals d
  where d.id = p_deal_id and auth.uid() is not null;
$$;

create or replace function public.is_deal_party(p_deal_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.deal_side(p_deal_id) is not null, false);
$$;

-- A party's current position on a milestone: their latest confirm or dispute.
create or replace function public.milestone_party_position(p_milestone_id uuid, p_party text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select e.kind
  from public.milestone_events e
  where e.milestone_id = p_milestone_id and e.party = p_party and e.kind in ('confirm', 'dispute')
  order by e.id desc
  limit 1;
$$;

-- The status of one milestone, worked out from its events. The same rules
-- live in src/lib/milestones.ts (unit tested) for display.
--   cancelled  both parties cancelled
--   disputed   either party's latest position is dispute
--   evidence   both confirmed and at least one evidence note recorded
--   both       both confirmed
--   delayed    a delay has been reported and it is not yet confirmed by both
--   one_party  one party confirmed
--   pending    nothing yet
create or replace function public.milestone_status(p_milestone_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  op_pos  text := public.milestone_party_position(p_milestone_id, 'operator');
  inv_pos text := public.milestone_party_position(p_milestone_id, 'investor');
  op_cancel  boolean;
  inv_cancel boolean;
  delayed    boolean;
  evidence   boolean;
begin
  select bool_or(kind = 'cancel' and party = 'operator'),
         bool_or(kind = 'cancel' and party = 'investor'),
         bool_or(kind = 'delay'),
         bool_or(kind = 'evidence')
    into op_cancel, inv_cancel, delayed, evidence
    from public.milestone_events where milestone_id = p_milestone_id;

  if coalesce(op_cancel, false) and coalesce(inv_cancel, false) then return 'cancelled'; end if;
  if op_pos = 'dispute' or inv_pos = 'dispute' then return 'disputed'; end if;
  if op_pos = 'confirm' and inv_pos = 'confirm' then
    return case when coalesce(evidence, false) then 'evidence' else 'both' end;
  end if;
  if coalesce(delayed, false) then return 'delayed'; end if;
  if op_pos = 'confirm' or inv_pos = 'confirm' then return 'one_party'; end if;
  return 'pending';
end;
$$;

-- Hash used for invite codes. Codes are normalised (spaces and dashes
-- removed, upper case) so "abcd-1234" and "ABCD 1234" match.
create or replace function public.invite_code_hash(p_code text)
returns text
language sql
immutable
set search_path = ''
as $$
  select encode(sha256(convert_to(upper(regexp_replace(coalesce(p_code, ''), '[\s-]', '', 'g')), 'UTF8')), 'hex');
$$;

create or replace function public.check_terms(p_amount integer, p_rate numeric, p_term integer, p_start date)
returns void
language plpgsql
immutable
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
end;
$$;

-- -----------------------------------------------------------------------------
-- Write functions (the only way members change deal data)
-- -----------------------------------------------------------------------------

-- Start a loan record. Returns the deal id and a one-time invite code. The
-- code is shown to the creator once and stored only as a hash.
create or replace function public.create_deal(
  p_title text, p_side text,
  p_amount_pounds integer, p_rate_pct numeric, p_term_months integer, p_start_on date
)
returns table (deal_id uuid, invite_code text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  code text;
  new_id uuid;
begin
  if me is null then raise exception 'sign in required' using errcode = '42501'; end if;
  if p_side not in ('operator', 'investor') then
    raise exception 'side must be operator or investor' using errcode = '22023';
  end if;
  if not exists (select 1 from public.member_roles m where m.user_id = me and m.role = p_side) then
    raise exception 'you need the % role to record a loan on that side', p_side using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_title, ''))) not between 3 and 120 then
    raise exception 'title must be 3 to 120 characters' using errcode = '22023';
  end if;
  perform public.check_terms(p_amount_pounds, p_rate_pct, p_term_months, p_start_on);

  -- 16 random hex characters (64 bits) from gen_random_uuid(), as XXXX-XXXX-XXXX-XXXX.
  code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 16));
  code := substr(code, 1, 4) || '-' || substr(code, 5, 4) || '-' || substr(code, 9, 4) || '-' || substr(code, 13, 4);

  insert into public.deals (title, created_by, creator_side, operator_id, investor_id, invite_code_hash, invite_expires_at)
  values (btrim(p_title), me, p_side,
          case when p_side = 'operator' then me end,
          case when p_side = 'investor' then me end,
          public.invite_code_hash(code), now() + interval '14 days')
  returning id into new_id;

  insert into public.deal_terms (deal_id, party, recorded_by, amount_pounds, rate_pct, term_months, start_on)
  values (new_id, p_side, me, p_amount_pounds, p_rate_pct, p_term_months, p_start_on);

  insert into public.deal_milestones (deal_id, pos, title)
  select new_id, s.pos, s.title from public.standard_milestones() s;

  perform public.log_event('deal.created', 'deal:' || new_id, 'side=' || p_side);
  return query select new_id, code;
end;
$$;

-- Join a loan record with the code the other party sent you, recording the
-- terms as you understand them.
create or replace function public.accept_deal_invite(
  p_code text, p_amount_pounds integer, p_rate_pct numeric, p_term_months integer, p_start_on date
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  d public.deals%rowtype;
  my_side text;
begin
  if me is null then raise exception 'sign in required' using errcode = '42501'; end if;
  perform public.check_terms(p_amount_pounds, p_rate_pct, p_term_months, p_start_on);

  select * into d from public.deals
   where invite_code_hash = public.invite_code_hash(p_code) and status = 'invited'
   for update;
  if not found or d.invite_expires_at < now() then
    raise exception 'this code is not valid or has expired' using errcode = 'P0002';
  end if;
  if d.created_by = me then
    raise exception 'you cannot accept your own invite' using errcode = '42501';
  end if;
  my_side := case when d.creator_side = 'operator' then 'investor' else 'operator' end;
  if not exists (select 1 from public.member_roles m where m.user_id = me and m.role = my_side) then
    raise exception 'you need the % role to join this loan record', my_side using errcode = '42501';
  end if;

  update public.deals set
    operator_id = case when my_side = 'operator' then me else operator_id end,
    investor_id = case when my_side = 'investor' then me else investor_id end,
    status = 'active', accepted_at = now(), invite_code_hash = null, invite_expires_at = null
  where id = d.id;

  insert into public.deal_terms (deal_id, party, recorded_by, amount_pounds, rate_pct, term_months, start_on)
  values (d.id, my_side, me, p_amount_pounds, p_rate_pct, p_term_months, p_start_on);

  perform public.log_event('deal.accepted', 'deal:' || d.id, 'side=' || my_side);
  return d.id;
end;
$$;

-- The creator may withdraw an invite nobody has accepted yet.
create or replace function public.withdraw_deal_invite(p_deal_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  update public.deals set status = 'withdrawn', invite_code_hash = null, invite_expires_at = null
   where id = p_deal_id and created_by = me and status = 'invited';
  if not found then
    raise exception 'no open invite of yours with that id' using errcode = 'P0002';
  end if;
  perform public.log_event('deal.withdrawn', 'deal:' || p_deal_id, null);
end;
$$;

-- Record a correction to your own side's terms. The old record stays.
create or replace function public.record_deal_terms(
  p_deal_id uuid, p_amount_pounds integer, p_rate_pct numeric, p_term_months integer, p_start_on date
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  my_side text := public.deal_side(p_deal_id);
begin
  if my_side is null then raise exception 'not a party to this loan record' using errcode = '42501'; end if;
  if (select status from public.deals where id = p_deal_id) <> 'active' then
    raise exception 'this loan record is not active' using errcode = '42501';
  end if;
  perform public.check_terms(p_amount_pounds, p_rate_pct, p_term_months, p_start_on);
  insert into public.deal_terms (deal_id, party, recorded_by, amount_pounds, rate_pct, term_months, start_on)
  values (p_deal_id, my_side, me, p_amount_pounds, p_rate_pct, p_term_months, p_start_on);
  perform public.log_event('deal.terms_recorded', 'deal:' || p_deal_id, 'side=' || my_side);
end;
$$;

-- Confirm, dispute, report a delay, describe evidence or cancel a milestone,
-- always as your own side.
create or replace function public.record_milestone_event(p_milestone_id uuid, p_kind text, p_note text default null)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  m public.deal_milestones%rowtype;
  my_side text;
  my_pos text;
  current_status text;
  note text := nullif(btrim(coalesce(p_note, '')), '');
  new_id bigint;
begin
  if me is null then raise exception 'sign in required' using errcode = '42501'; end if;
  if p_kind not in ('confirm', 'dispute', 'delay', 'evidence', 'cancel') then
    raise exception 'unknown action' using errcode = '22023';
  end if;
  if note is not null and char_length(note) > 1000 then
    raise exception 'note must be 1,000 characters or fewer' using errcode = '22023';
  end if;

  select * into m from public.deal_milestones where id = p_milestone_id;
  if not found then raise exception 'milestone not found' using errcode = 'P0002'; end if;
  -- Serialise events on one milestone so two quick clicks cannot race.
  perform 1 from public.deals where id = m.deal_id for update;

  my_side := public.deal_side(m.deal_id);
  if my_side is null then raise exception 'not a party to this loan record' using errcode = '42501'; end if;
  if (select status from public.deals where id = m.deal_id) <> 'active' then
    raise exception 'this loan record is not active yet' using errcode = '42501';
  end if;

  current_status := public.milestone_status(m.id);
  my_pos := public.milestone_party_position(m.id, my_side);

  if current_status = 'cancelled' then
    raise exception 'this milestone was cancelled by both parties' using errcode = '42501';
  end if;
  if p_kind in ('dispute', 'delay', 'cancel', 'evidence') and note is null then
    raise exception 'please add a short note' using errcode = '22023';
  end if;
  if p_kind = 'confirm' and my_pos = 'confirm' then
    raise exception 'you have already confirmed this milestone' using errcode = '22023';
  end if;
  if p_kind = 'dispute' and my_pos = 'dispute' then
    raise exception 'you have already disputed this milestone' using errcode = '22023';
  end if;
  if p_kind = 'cancel' and current_status in ('both', 'evidence') then
    raise exception 'a milestone confirmed by both parties cannot be cancelled' using errcode = '42501';
  end if;
  if p_kind = 'cancel' and exists (
       select 1 from public.milestone_events e
       where e.milestone_id = m.id and e.party = my_side and e.kind = 'cancel') then
    raise exception 'you have already asked to cancel this milestone' using errcode = '22023';
  end if;

  insert into public.milestone_events (milestone_id, deal_id, actor_id, party, kind, note)
  values (m.id, m.deal_id, me, my_side, p_kind, note)
  returning id into new_id;

  perform public.log_event('milestone.' || p_kind, 'milestone:' || m.id, 'deal=' || m.deal_id || ' side=' || my_side);
  return new_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Read helpers
-- -----------------------------------------------------------------------------
-- The signed-in member's deals with the other party's name. Profiles stay
-- private (stage 1); this function reveals only the counterparty's full name,
-- and only to the other person on the same deal.
create or replace function public.my_deals_rows()
returns table (
  id                uuid,
  title             text,
  status            text,
  my_side           text,
  counterparty_id   uuid,
  counterparty_name text,
  is_creator        boolean,
  invite_expires_at timestamptz,
  created_at        timestamptz,
  accepted_at       timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select d.id, d.title, d.status,
         case when d.operator_id = auth.uid() then 'operator' else 'investor' end,
         cp.id, cp.full_name,
         d.created_by = auth.uid(),
         d.invite_expires_at, d.created_at, d.accepted_at
  from public.deals d
  left join public.profiles cp
    on cp.id = case when d.operator_id = auth.uid() then d.investor_id else d.operator_id end
  where auth.uid() is not null
    and (d.operator_id = auth.uid() or d.investor_id = auth.uid());
$$;

create view public.my_deals
with (security_invoker = true)
as
  select * from public.my_deals_rows();

comment on view public.my_deals is
  'The signed-in member''s loan records, with the other party''s name only.';

-- Each milestone of a deal with its worked-out status, for parties and staff.
create or replace function public.deal_milestone_states(p_deal_id uuid)
returns table (id uuid, deal_id uuid, pos smallint, title text, status text,
               operator_position text, investor_position text)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.deal_id, m.pos, m.title,
         public.milestone_status(m.id),
         public.milestone_party_position(m.id, 'operator'),
         public.milestone_party_position(m.id, 'investor')
  from public.deal_milestones m
  where m.deal_id = p_deal_id
    and (public.is_deal_party(p_deal_id) or public.is_staff())
  order by m.pos;
$$;

-- =============================================================================
-- Row level security
-- =============================================================================
alter table public.deals            enable row level security;
alter table public.deal_terms       enable row level security;
alter table public.deal_milestones  enable row level security;
alter table public.milestone_events enable row level security;
alter table public.deal_messages    enable row level security;

create policy deals_select_party on public.deals
  for select to authenticated
  using (operator_id = (select auth.uid()) or investor_id = (select auth.uid()));

create policy deals_select_staff on public.deals
  for select to authenticated
  using ((select public.is_staff()));

create policy deal_terms_select_party on public.deal_terms
  for select to authenticated
  using (public.is_deal_party(deal_id) or (select public.is_staff()));

create policy deal_milestones_select_party on public.deal_milestones
  for select to authenticated
  using (public.is_deal_party(deal_id) or (select public.is_staff()));

create policy milestone_events_select_party on public.milestone_events
  for select to authenticated
  using (public.is_deal_party(deal_id) or (select public.is_staff()));

-- Messages: the two parties only. Staff deliberately cannot read them.
create policy deal_messages_select_party on public.deal_messages
  for select to authenticated
  using (public.is_deal_party(deal_id));

create policy deal_messages_insert_party on public.deal_messages
  for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and public.is_deal_party(deal_id)
    and exists (select 1 from public.deals d where d.id = deal_id and d.status = 'active')
  );

-- =============================================================================
-- Privileges
-- =============================================================================
revoke all on table
  public.deals, public.deal_terms, public.deal_milestones, public.milestone_events,
  public.deal_messages, public.my_deals
from public, anon, authenticated;

grant select         on public.deals            to authenticated;
grant select         on public.deal_terms       to authenticated;
grant select         on public.deal_milestones  to authenticated;
grant select         on public.milestone_events to authenticated;
grant select         on public.my_deals         to authenticated;
grant select, insert (deal_id, sender_id, body) on public.deal_messages to authenticated;

-- Server code (service_role) may read, but the history tables are
-- append-only for everyone and deals change only through the functions.
revoke insert, update, delete, truncate on public.milestone_events, public.deal_messages, public.deal_terms, public.deal_milestones from service_role;
revoke delete, truncate on public.deals from service_role;
grant select on public.deals, public.deal_terms, public.deal_milestones, public.milestone_events, public.deal_messages, public.my_deals to service_role;

revoke all on function public.deals_guard()                     from public, anon, authenticated;
revoke all on function public.append_only_block_changes()       from public, anon, authenticated;
revoke all on function public.deal_side(uuid)                   from public, anon;
revoke all on function public.is_deal_party(uuid)               from public, anon;
revoke all on function public.milestone_party_position(uuid, text) from public, anon;
revoke all on function public.milestone_status(uuid)            from public, anon;
revoke all on function public.standard_milestones()             from public, anon;
revoke all on function public.invite_code_hash(text)            from public, anon, authenticated;
revoke all on function public.check_terms(integer, numeric, integer, date) from public, anon, authenticated;
revoke all on function public.create_deal(text, text, integer, numeric, integer, date) from public, anon;
revoke all on function public.accept_deal_invite(text, integer, numeric, integer, date) from public, anon;
revoke all on function public.withdraw_deal_invite(uuid)        from public, anon;
revoke all on function public.record_deal_terms(uuid, integer, numeric, integer, date) from public, anon;
revoke all on function public.record_milestone_event(uuid, text, text) from public, anon;
revoke all on function public.my_deals_rows()                   from public, anon;
revoke all on function public.deal_milestone_states(uuid)       from public, anon;

grant execute on function public.deal_side(uuid)                   to authenticated, service_role;
grant execute on function public.is_deal_party(uuid)               to authenticated, service_role;
grant execute on function public.milestone_party_position(uuid, text) to authenticated, service_role;
grant execute on function public.milestone_status(uuid)            to authenticated, service_role;
grant execute on function public.standard_milestones()             to authenticated, service_role;
grant execute on function public.create_deal(text, text, integer, numeric, integer, date) to authenticated;
grant execute on function public.accept_deal_invite(text, integer, numeric, integer, date) to authenticated;
grant execute on function public.withdraw_deal_invite(uuid)        to authenticated;
grant execute on function public.record_deal_terms(uuid, integer, numeric, integer, date) to authenticated;
grant execute on function public.record_milestone_event(uuid, text, text) to authenticated;
grant execute on function public.my_deals_rows()                   to authenticated, service_role;
grant execute on function public.deal_milestone_states(uuid)       to authenticated, service_role;
