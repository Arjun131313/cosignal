-- =============================================================================
-- Account security, membership records (billing OFF), and counts with nobody in them
-- =============================================================================
-- 1. Where a member is signed in, and when they signed in from somewhere new.
-- 2. Membership: who is on which plan, the 50 founding places, and what the
--    payment company told us. Nothing here takes a payment. No payment details
--    are ever stored. The `billing` switch is off: until the founder turns it
--    on nobody can start a membership and nobody needs one.
--    Paying is never approval: member_approved() does not look at any of this.
-- 3. Totals for staff. No member, address, device or cookie is kept with a count.
-- 4. Questions to staff get a reference, a priority and somebody dealing with them.

alter table public.platform_switches drop constraint platform_switches_key_check;
alter table public.platform_switches add constraint platform_switches_key_check check (key in
  ('listings', 'introductions', 'open_sign_up', 'public_contact', 'company_watch', 'public_track_records', 'invitation_requests', 'pilot_list', 'second_reviewer', 'verification', 'email_sending', 'billing', 'visitor_counts'));
insert into public.platform_switches (key, enabled) values ('billing', false), ('visitor_counts', false);

-- -----------------------------------------------------------------------------
-- 1. Signed-in devices
-- -----------------------------------------------------------------------------
create table public.sign_ins (
  session_id uuid primary key,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  -- "Chrome on Windows", as the browser described itself. No address or place.
  device     text not null check (device ~ '^[A-Za-z ]{3,40}$'),
  first_at   timestamptz not null default now()
);
create index sign_ins_user_idx on public.sign_ins (user_id, first_at desc);
comment on table public.sign_ins is 'One row for each sign-in, kept for 90 days. Shown to that member only.';
alter table public.sign_ins enable row level security;
revoke all on public.sign_ins from public, anon, authenticated, service_role;

-- Is the session behind this request still open? A token without a session id (none are issued by
-- the sign-in service) is left to the other checks.
create function public.session_open()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select auth.jwt() ->> 'session_id' is null or exists (select 1 from auth.sessions x where x.id::text = auth.jwt() ->> 'session_id' and x.user_id = auth.uid()) $$;
revoke all on function public.session_open() from public, anon, authenticated, service_role;

-- Called by the site on a member's pages. Does nothing after the first time in each session.
create function public.note_sign_in(p_device text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  sid uuid := nullif(auth.jwt() ->> 'session_id', '')::uuid;
  dev text := case when p_device ~ '^[A-Za-z ]{3,40}$' then p_device else 'Unknown device' end;
  known boolean;
  any_before boolean;
  half record;
begin
  if auth.uid() is null or not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  if sid is null then return; end if;
  -- The password was right, and ten minutes later no page has been opened: somebody stopped
  -- at the six-digit code, or is not using this site at all. Either way the member should know.
  for half in select x.id, x.created_at from auth.sessions x
               where x.user_id = auth.uid() and x.id <> sid and x.created_at < now() - interval '10 minutes'
                 and x.created_at > (select min(s.first_at) from public.sign_ins s where s.user_id = auth.uid())
                 and not exists (select 1 from public.sign_ins s where s.session_id = x.id) loop
    insert into public.sign_ins (session_id, user_id, device, first_at) values (half.id, auth.uid(), 'Unknown device', half.created_at) on conflict do nothing;
    if found then perform public.notify_member(auth.uid(), 'sign_in_unfinished', null); end if;
  end loop;
  update public.sign_ins s set device = dev where s.session_id = sid and s.user_id = auth.uid() and s.device = 'Unknown device' and dev <> s.device;
  if exists (select 1 from public.sign_ins s where s.session_id = sid) then return; end if;
  if not exists (select 1 from auth.sessions x where x.id = sid and x.user_id = auth.uid()) then return; end if;
  select count(*) > 0, coalesce(bool_or(s.device = dev), false) into any_before, known from public.sign_ins s where s.user_id = auth.uid();
  insert into public.sign_ins (session_id, user_id, device) values (sid, auth.uid(), dev) on conflict do nothing;
  if found and any_before and not known then perform public.notify_member(auth.uid(), 'sign_in_new_device', null); end if;
end;
$$;

create function public.my_sign_ins()
returns table (id uuid, device text, signed_in_at timestamptz, last_used_at timestamptz, open boolean, this_one boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(x.id, s.session_id), coalesce(s.device, 'Unknown device'), coalesce(x.created_at, s.first_at),
         greatest(x.refreshed_at at time zone 'utc', x.created_at), x.id is not null,
         coalesce(x.id, s.session_id)::text = auth.jwt() ->> 'session_id'
    from (select * from auth.sessions a where a.user_id = auth.uid() and (a.not_after is null or a.not_after > now())) x
    full join (select * from public.sign_ins b where b.user_id = auth.uid()) s on s.session_id = x.id
   where public.strong_session()
   order by x.id is not null desc, coalesce(x.created_at, s.first_at) desc
   limit 60;
$$;

create function public.end_my_sign_in(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  if p_id::text = auth.jwt() ->> 'session_id' then raise exception 'that is the device you are using: use Sign out instead' using errcode = '22023'; end if;
  delete from auth.sessions x where x.id = p_id and x.user_id = auth.uid();
  if not found then raise exception 'that device is already signed out' using errcode = 'P0002'; end if;
  perform public.write_audit('account.device_signed_out', 'member:' || auth.uid(), null);
end;
$$;
revoke all on function public.note_sign_in(text), public.my_sign_ins(), public.end_my_sign_in(uuid) from public, anon, authenticated, service_role;
grant execute on function public.note_sign_in(text), public.my_sign_ins(), public.end_my_sign_in(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 2. Membership records
-- -----------------------------------------------------------------------------
-- Prices in pence before VAT, decided by the founder. src/lib/pricing.ts shows the same ones (tested).
create function public.plan_price(p_plan text)
returns integer
language sql
immutable
set search_path = ''
as $$ select case p_plan when 'founding' then 4000 when 'standard' then 5900 when 'professional' then 9900 when 'business' then 14900 end $$;

create table public.memberships (
  id             uuid primary key default gen_random_uuid(),
  ref            text not null unique default public.make_reference('MEM'),
  user_id        uuid not null references public.profiles (id) on delete cascade,
  plan           text not null check (plan in ('founding', 'standard', 'professional', 'business')),
  -- What this member agreed to. A later change to plan_price() never touches it.
  monthly_pence  integer not null check (monthly_pence > 0),
  -- Took one of the 50 places. Stays true after a change of plan, so a place once paid for is never given out twice.
  founding       boolean not null default false,
  trial_days     integer not null default 0 check (trial_days between 0 and 7),
  -- started: chose a plan, and the payment company has not confirmed anything yet.
  state          text not null default 'started' check (state in ('started', 'trial', 'active', 'payment_failed', 'ended')),
  started_at     timestamptz not null default now(),
  trial_ends_at  timestamptz,
  first_paid_at  timestamptz,
  paid_until     timestamptz,
  cancel_on      timestamptz,
  next_plan      text check (next_plan in ('standard', 'professional', 'business')),
  ended_at       timestamptz,
  provider       text check (char_length(provider) <= 40),
  provider_ref   text check (char_length(provider_ref) <= 120),
  -- The member asked for something the payment company has not been told yet.
  tell_provider  boolean not null default false,
  last_event_at  timestamptz
);
create unique index memberships_one_open on public.memberships (user_id) where state <> 'ended';
create index memberships_user_idx on public.memberships (user_id);
comment on table public.memberships is 'Which plan an operator is on. Written by functions only. Never evidence, never part of a check.';

create table public.billing_events (
  id            text primary key check (char_length(id) between 5 and 200),
  membership_id uuid not null references public.memberships (id) on delete cascade,
  kind          text not null,
  happened_at   timestamptz not null,
  received_at   timestamptz not null default now(),
  outcome       text not null default 'applied' check (outcome in ('applied', 'late'))
);
create index billing_events_membership_idx on public.billing_events (membership_id, happened_at);
comment on table public.billing_events is 'What the payment company told us, once each. The message itself is not kept.';

create table public.billing_invoices (
  number        text primary key check (char_length(number) between 1 and 80),
  membership_id uuid not null references public.memberships (id) on delete cascade,
  issued_at     timestamptz not null,
  net_pence     integer not null check (net_pence >= 0),
  vat_pence     integer not null default 0 check (vat_pence >= 0),
  status        text not null check (status in ('to_pay', 'paid', 'failed', 'refunded')),
  settled_at    timestamptz
);
create index billing_invoices_membership_idx on public.billing_invoices (membership_id, issued_at desc);

alter table public.memberships enable row level security;
alter table public.billing_events enable row level security;
alter table public.billing_invoices enable row level security;
revoke all on public.memberships, public.billing_events, public.billing_invoices from public, anon, authenticated, service_role;

create function public.billing_open()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select coalesce((select s.enabled from public.platform_switches s where s.key = 'billing'), false) $$;

-- Does this operator need to do anything about payment before new investors can find them?
-- Always "no" while billing is off. After a failed payment there are 14 days to put it right.
create function public.membership_covers(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not public.billing_open()
      or exists (select 1 from public.sandbox_members s where s.user_id = p_user)
      or exists (select 1 from public.memberships m where m.user_id = p_user
                   and (m.state in ('trial', 'active') or (m.state = 'payment_failed' and coalesce(m.paid_until, m.trial_ends_at) > now() - interval '14 days')));
$$;

-- A founding place is taken by a paying or trying member, by anybody who ever paid the
-- founding price, or for an hour by somebody on their way to pay.
create function public.founding_places_taken()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(distinct m.user_id)::integer from public.memberships m
   where m.founding
     and (m.state in ('trial', 'active', 'payment_failed') or m.first_paid_at is not null or (m.state = 'started' and m.started_at > now() - interval '1 hour'));
$$;

-- Kept only while continuously subscribed: somebody who paid it and left does not get it back.
create function public.founding_open_to(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.founding_places_taken() < 50
     and not exists (select 1 from public.memberships m where m.user_id = p_user and m.state = 'ended' and m.first_paid_at is not null);
$$;

create function public.start_membership(p_plan text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  new_id uuid;
begin
  if me is null or not public.has_aal2() then raise exception 'operators need two-step sign-in for this' using errcode = '42501'; end if;
  if not public.billing_open() then raise exception 'memberships are not open yet, and nobody is charged' using errcode = '42501'; end if;
  if not public.has_role('operator') then raise exception 'only operators pay: investors are free' using errcode = '22023'; end if;
  -- Checked first, so nobody pays and is then turned down.
  if not public.member_approved(me, 'operator') then raise exception 'we need to finish your checks before you can start a membership' using errcode = '22023'; end if;
  if p_plan is null or public.plan_price(p_plan) is null then raise exception 'choose a plan' using errcode = '22023'; end if;
  -- One at a time, so two people can never take the last founding place.
  perform pg_advisory_xact_lock(hashtext('cosignal.founding'));
  if exists (select 1 from public.memberships m where m.user_id = me and m.state not in ('started', 'ended')) then raise exception 'you already have a membership' using errcode = '22023'; end if;
  if p_plan = 'founding' and not public.founding_open_to(me) then raise exception 'the founding price is not open to you: choose another plan' using errcode = '22023'; end if;
  if p_plan <> 'founding' and public.founding_open_to(me) then raise exception 'the other plans open once the founding places are taken' using errcode = '22023'; end if;
  -- Choosing again changes the same row, so a payment page already open in another tab still has a membership to pay for.
  insert into public.memberships (user_id, plan, monthly_pence, founding, trial_days)
  values (me, p_plan, public.plan_price(p_plan), p_plan = 'founding', case when exists (select 1 from public.memberships m where m.user_id = me and (m.trial_ends_at is not null or m.first_paid_at is not null)) then 0 else 7 end)
  on conflict (user_id) where state <> 'ended' do update set plan = excluded.plan, monthly_pence = excluded.monthly_pence, founding = excluded.founding, trial_days = excluded.trial_days, started_at = now()
  returning id into new_id;
  perform public.write_audit('membership.started', 'membership:' || new_id, 'plan=' || p_plan);
  return new_id;
end;
$$;

-- The member's own choice counts from the moment they make it. The server then tells the payment company.
create function public.change_membership(p_action text, p_plan text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.memberships%rowtype;
begin
  if auth.uid() is null or not public.has_aal2() then raise exception 'operators need two-step sign-in for this' using errcode = '42501'; end if;
  select * into m from public.memberships x where x.user_id = auth.uid() and x.state <> 'ended' for update;
  if not found then raise exception 'you have no membership to change' using errcode = 'P0002'; end if;
  if p_action = 'cancel' and m.cancel_on is null then
    if m.state = 'started' then
      update public.memberships x set state = 'ended', ended_at = now(), tell_provider = x.provider_ref is not null where x.id = m.id;
    else
      update public.memberships x set cancel_on = greatest(now(), coalesce(case when m.state = 'trial' then m.trial_ends_at end, m.paid_until, m.trial_ends_at)), next_plan = null, tell_provider = true where x.id = m.id;
    end if;
  elsif p_action = 'keep' and m.cancel_on > now() then
    update public.memberships x set cancel_on = null, tell_provider = true where x.id = m.id;
  elsif p_action = 'switch' and m.state = 'active' and m.cancel_on is null and p_plan in ('standard', 'professional', 'business') and p_plan is distinct from m.plan then
    update public.memberships x set next_plan = p_plan, tell_provider = true where x.id = m.id;
  elsif p_action = 'stay' and m.next_plan is not null then
    update public.memberships x set next_plan = null, tell_provider = true where x.id = m.id;
  else
    raise exception 'that cannot be done with your membership as it is now' using errcode = '22023';
  end if;
  perform public.write_audit('membership.' || p_action, 'membership:' || m.id, case when p_action = 'switch' then 'plan=' || p_plan end);
end;
$$;

-- The only way a membership becomes paid. For the server, after it has checked the
-- payment company's signature. The same message twice changes nothing, and one that
-- arrives late never undoes a newer one.
create function public.apply_billing_event(p_event_id text, p_membership uuid, p_kind text, p_at timestamptz, p_details jsonb default '{}')
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.memberships%rowtype;
  late boolean;
begin
  if p_kind is null or p_kind not in ('trial_started', 'paid', 'payment_failed', 'plan_changed', 'cancel_set', 'cancel_cleared', 'ended', 'invoice', 'refunded') then
    raise exception 'unknown billing event' using errcode = '22023';
  end if;
  if p_at is null or p_at > now() + interval '1 day' then raise exception 'a billing event needs its time' using errcode = '22023'; end if;
  select * into m from public.memberships x where x.id = p_membership for update;
  if not found then raise exception 'membership not found' using errcode = 'P0002'; end if;
  if exists (select 1 from public.billing_events e where e.id = p_event_id) then return 'repeat'; end if;
  late := p_kind not in ('invoice', 'refunded') and (m.state = 'ended' or p_at < m.last_event_at);
  insert into public.billing_events (id, membership_id, kind, happened_at, outcome) values (p_event_id, m.id, p_kind, p_at, case when late then 'late' else 'applied' end);

  -- An invoice is a record of money, so it is kept even when the news is old.
  if p_details ? 'invoice' then
    insert into public.billing_invoices (number, membership_id, issued_at, net_pence, vat_pence, status, settled_at)
    values (p_details ->> 'invoice', m.id, p_at, (p_details ->> 'net_pence')::integer, coalesce((p_details ->> 'vat_pence')::integer, 0),
            case p_kind when 'paid' then 'paid' when 'payment_failed' then 'failed' when 'refunded' then 'refunded' else 'to_pay' end, case when p_kind in ('paid', 'refunded') then p_at end)
    on conflict (number) do update set status = excluded.status, settled_at = excluded.settled_at
      where billing_invoices.membership_id = excluded.membership_id
        and case billing_invoices.status when 'refunded' then false when 'paid' then excluded.status = 'refunded' else excluded.status <> 'to_pay' end;
  end if;
  if p_kind = 'paid' then update public.memberships x set first_paid_at = coalesce(x.first_paid_at, p_at) where x.id = m.id; end if;
  if late then
    if p_kind = 'ended' then update public.memberships x set tell_provider = false where x.id = m.id; end if;
    return 'late';
  end if;

  update public.memberships x set
    provider = coalesce(p_details ->> 'provider', x.provider),
    provider_ref = coalesce(p_details ->> 'provider_ref', x.provider_ref),
    last_event_at = case when p_kind in ('invoice', 'refunded') then x.last_event_at else p_at end,
    state = case p_kind when 'trial_started' then 'trial' when 'paid' then 'active' when 'payment_failed' then 'payment_failed' when 'ended' then 'ended' else x.state end,
    trial_ends_at = case when p_kind = 'trial_started' then p_at + make_interval(days => x.trial_days) else x.trial_ends_at end,
    paid_until = case when p_kind = 'paid' then greatest(x.paid_until, (p_details ->> 'until')::timestamptz) else x.paid_until end,
    cancel_on = case p_kind when 'cancel_set' then coalesce((p_details ->> 'until')::timestamptz, x.cancel_on) when 'cancel_cleared' then null else x.cancel_on end,
    ended_at = case when p_kind = 'ended' then p_at else x.ended_at end,
    tell_provider = case when p_kind in ('cancel_set', 'cancel_cleared', 'plan_changed', 'ended') then false else x.tell_provider end,
    -- The founding price cannot be given again by a message from outside.
    plan = case when p_kind = 'plan_changed' and p_details ->> 'plan' in ('standard', 'professional', 'business') then p_details ->> 'plan' else x.plan end,
    monthly_pence = case when p_kind = 'plan_changed' and p_details ->> 'plan' in ('standard', 'professional', 'business') then public.plan_price(p_details ->> 'plan') else x.monthly_pence end,
    next_plan = case when p_kind in ('plan_changed', 'ended') then null else x.next_plan end
   where x.id = m.id;
  if p_kind = 'payment_failed' and m.state <> 'payment_failed' then perform public.notify_member(m.user_id, 'membership_payment_failed', null); end if;
  if p_kind = 'ended' then perform public.notify_member(m.user_id, 'membership_ended', null); end if;
  if p_kind in ('trial_started', 'paid') and m.state = 'started' then perform public.notify_member(m.user_id, 'membership_started', null); end if;
  perform public.write_audit('membership.' || p_kind, 'membership:' || m.id, null);
  return 'applied';
end;
$$;

-- One row for an operator: what is open to them, and their latest membership if there is one.
create function public.my_membership()
returns table (billing_open boolean, approved boolean, founding_open boolean, ref text, plan text, monthly_pence integer, state text, trial_ends_at timestamptz, paid_until timestamptz, cancel_on timestamptz, next_plan text, ended_at timestamptz, covered boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select public.billing_open(), public.member_approved(auth.uid(), 'operator'), public.founding_open_to(auth.uid()),
         m.ref, m.plan, m.monthly_pence, m.state, m.trial_ends_at, m.paid_until, m.cancel_on, m.next_plan, m.ended_at, public.membership_covers(auth.uid())
    from (select 1) one left join lateral (select * from public.memberships x where x.user_id = auth.uid() order by x.state <> 'ended' desc, x.started_at desc limit 1) m on true
   where public.has_aal2() and public.has_role('operator');
$$;

create function public.my_invoices()
returns table (number text, issued_at timestamptz, net_pence integer, vat_pence integer, status text, settled_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select i.number, i.issued_at, i.net_pence, i.vat_pence, i.status, i.settled_at
    from public.billing_invoices i join public.memberships m on m.id = i.membership_id
   where public.strong_session() and m.user_id = auth.uid() order by i.issued_at desc limit 200;
$$;

create function public.membership_list()
returns table (user_id uuid, member_name text, ref text, plan text, monthly_pence integer, state text, started_at timestamptz, trial_ends_at timestamptz, paid_until timestamptz, cancel_on timestamptz, ended_at timestamptz, tell_provider boolean)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_staff_aal2() then raise exception 'staff with two-step sign-in only' using errcode = '42501'; end if;
  perform public.write_audit('staff.memberships_opened', null, null);
  return query select m.user_id, p.full_name, m.ref, m.plan, m.monthly_pence, m.state, m.started_at, m.trial_ends_at, m.paid_until, m.cancel_on, m.ended_at, m.tell_provider
    from public.memberships m join public.profiles p on p.id = m.user_id where m.state <> 'started' order by m.state = 'payment_failed' desc, m.state <> 'ended' desc, m.started_at desc limit 500;
end;
$$;

revoke all on function public.plan_price(text), public.billing_open(), public.membership_covers(uuid), public.founding_places_taken(), public.founding_open_to(uuid), public.start_membership(text),
  public.change_membership(text, text), public.apply_billing_event(text, uuid, text, timestamptz, jsonb), public.my_membership(), public.my_invoices(), public.membership_list() from public, anon, authenticated, service_role;
grant execute on function public.start_membership(text), public.change_membership(text, text), public.my_membership(), public.my_invoices(), public.membership_list() to authenticated;
grant execute on function public.apply_billing_event(text, uuid, text, timestamptz, jsonb) to service_role;

-- -----------------------------------------------------------------------------
-- 3. Counts with nobody in them
-- -----------------------------------------------------------------------------
create table public.daily_counts (
  day    date not null default current_date,
  name   text not null check (name in ('home', 'for_investors', 'for_operators', 'pricing', 'marketplace', 'help', 'apply_opened', 'apply_started', 'sign_up_opened',
                                       'search', 'search_empty', 'project_opened', 'operator_opened', 'saved', 'compared')),
  -- Where a visitor came from, as one of five words. Empty for anything a member did.
  source text not null default '' check (source in ('', 'direct', 'search_engine', 'social', 'other_site', 'this_site')),
  amount integer not null default 1 check (amount between 1 and 1000000),
  primary key (day, name, source)
);
comment on table public.daily_counts is 'Totals for each day. No member, address, device, cookie or link is kept with a count, so a count can never be traced to a person.';
alter table public.daily_counts enable row level security;
revoke all on public.daily_counts from public, anon, authenticated, service_role;

create function public.add_count(p_name text, p_source text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.daily_counts as c (name, source) values (p_name, p_source)
  on conflict (day, name, source) do update set amount = least(c.amount + 1, 1000000);
$$;

create function public.count_visit(p_name text, p_source text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not coalesce((select s.enabled from public.platform_switches s where s.key = 'visitor_counts'), false) then return; end if;
  if p_name not in ('home', 'for_investors', 'for_operators', 'pricing', 'marketplace', 'help', 'apply_opened', 'apply_started', 'sign_up_opened')
     or p_source not in ('direct', 'search_engine', 'social', 'other_site', 'this_site') then return; end if;
  perform public.add_count(p_name, p_source);
end;
$$;

-- Only while real finding is open, and never for test logins.
create function public.count_use(p_name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  if p_name not in ('search', 'search_empty', 'project_opened', 'operator_opened', 'saved', 'compared') then return; end if;
  if not coalesce((select s.enabled from public.platform_switches s where s.key = 'listings'), false)
     or exists (select 1 from public.sandbox_members s where s.user_id = auth.uid()) or not public.member_approved(auth.uid(), 'investor') then return; end if;
  perform public.add_count(p_name, '');
end;
$$;

-- The last 30 days, or now. What investors do while looking is private to them, so those
-- totals stay hidden until there are enough people for a total to say nothing about one.
create function public.staff_numbers()
returns table (name text, side text, amount numeric, hidden boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  since timestamptz := now() - interval '30 days';
  approved_investors integer;
begin
  if not public.is_staff_aal2() then raise exception 'staff with two-step sign-in only' using errcode = '42501'; end if;
  select count(*) into approved_investors from public.member_applications a
   where a.role = 'investor' and a.state = 'approved' and public.member_approved(a.user_id, 'investor') and not exists (select 1 from public.sandbox_members s where s.user_id = a.user_id);
  return query
  with real as (
    select a.* from public.member_applications a where not exists (select 1 from public.sandbox_members s where s.user_id = a.user_id)
  ), decided as (
    select r.*, case when r.state = 'approved' then 1 else 0 end as said_yes from real r where r.decided_at >= since and r.state in ('approved', 'unsuccessful')
  ), intro as (
    select i.*, (select max(f.at) from (select min(x.created_at) as at from public.introduction_messages x
                   where x.introduction_id = i.id and i.accepted_at is not null and x.created_at >= i.accepted_at group by x.sender) f having count(*) = 2) as both_wrote_at
      from public.introductions i
     where not exists (select 1 from public.sandbox_members s where s.user_id in (i.investor_id, i.operator_id))
  ), member_ship as (
    select m.* from public.memberships m where m.state <> 'started' and not exists (select 1 from public.sandbox_members s where s.user_id = m.user_id)
  )
  -- Finding us
  select 'visit_' || c.name, c.source, sum(c.amount)::numeric, false from public.daily_counts c where c.source <> '' and c.day > current_date - 30 group by c.name, c.source
  union all select 'requests_sent', q.side, count(*)::numeric, false from public.invitation_requests q where q.created_at >= since group by q.side
  union all select 'requests_confirmed', q.side, count(*)::numeric, false from public.invitation_requests q where q.confirmed_at >= since group by q.side
  union all select 'accounts_opened', r.role::text, count(*)::numeric, false from public.profiles p join public.member_roles r on r.user_id = p.id
     where p.created_at >= since and r.role::text in ('investor', 'operator') and not exists (select 1 from public.sandbox_members s where s.user_id = p.id) group by r.role
  -- Checks
  union all select 'applied', r.role, count(*)::numeric, false from real r where r.submitted_at >= since group by r.role
  union all select 'waiting_for_us', r.role, count(*)::numeric, false from real r where r.state in ('submitted', 'under_review', 'evidence_submitted', 'recommended', 'appealed') group by r.role
  union all select 'waiting_for_them', r.role, count(*)::numeric, false from real r where r.state = 'evidence_requested' group by r.role
  union all select 'decided', d.role, count(*)::numeric, false from decided d group by d.role
  union all select 'approved_percent', d.role, round(100.0 * sum(d.said_yes) / count(*)), false from decided d group by d.role
  union all select 'days_to_decide', d.role, round((percentile_cont(0.5) within group (order by extract(epoch from d.decided_at - d.submitted_at)) / 86400)::numeric, 1), false from decided d group by d.role
  union all select 'approved_now', x.role, count(*)::numeric, false from real x where x.state = 'approved' and public.member_approved(x.user_id, x.role) group by x.role
  union all select 'checks_run_out', x.role, count(*)::numeric, false from real x where x.state = 'approved' and not public.member_approved(x.user_id, x.role) group by x.role
  -- Looking
  -- All six lines always, so that a missing one says nothing. Finished days only and rounded
  -- down to ten, so watching the page never shows one person's afternoon.
  union all select 'use_' || u.name, '', case when t.enough then floor(t.total / 10.0) * 10 end, not t.enough
     from (values ('search'), ('search_empty'), ('project_opened'), ('operator_opened'), ('saved'), ('compared')) u(name)
     cross join lateral (select coalesce(sum(c.amount), 0) as total, approved_investors >= 20 and coalesce(sum(c.amount), 0) >= 50 as enough
                           from public.daily_counts c where c.source = '' and c.name = u.name and c.day < current_date and c.day >= current_date - 30) t
  -- Meeting
  union all select 'introductions_asked', i.started_by, count(*)::numeric, false from intro i where i.created_at >= since group by i.started_by
  union all select 'introductions_accepted', i.started_by, count(*)::numeric, false from intro i where i.accepted_at >= since group by i.started_by
  union all select 'introductions_accepted_percent', '', round(100.0 * count(i.accepted_at) / count(*)), false from intro i where i.created_at >= since having count(*) > 0
  union all select 'connections', '', count(*)::numeric, false from intro i where i.both_wrote_at >= since
  union all select 'connections_ever', '', count(*)::numeric, false from intro i where i.both_wrote_at is not null
  union all select 'days_to_connection', '', round((percentile_cont(0.5) within group (order by extract(epoch from i.both_wrote_at - i.created_at)) / 86400)::numeric, 1), false from intro i where i.both_wrote_at >= since having count(*) > 0
  union all select 'met_again', '', count(*)::numeric, false from (select 1 from public.deals d where d.status = 'active' and d.operator_id is not null and d.investor_id is not null
     and not exists (select 1 from public.sandbox_members s where s.user_id in (d.operator_id, d.investor_id)) group by d.operator_id, d.investor_id having count(*) > 1) x
  -- Membership
  union all select 'members_paying', '', count(*)::numeric, false from member_ship m where m.state in ('active', 'payment_failed')
  union all select 'members_trying', '', count(*)::numeric, false from member_ship m where m.state = 'trial'
  union all select 'members_payment_failed', '', count(*)::numeric, false from member_ship m where m.state = 'payment_failed'
  union all select 'members_leaving', '', count(*)::numeric, false from member_ship m where m.state <> 'ended' and m.cancel_on is not null
  union all select 'members_left', '', count(*)::numeric, false from member_ship m where m.ended_at >= since
  union all select 'monthly_income_pounds', '', round(coalesce(sum(m.monthly_pence), 0) / 100.0), false from member_ship m where m.state = 'active'
  union all select 'founding_places_taken', '', public.founding_places_taken()::numeric, false
  union all select 'trials_kept_percent', '', round(100.0 * count(m.first_paid_at) / count(*)), false from member_ship m where m.trial_ends_at < now() having count(*) > 0;
end;
$$;

revoke all on function public.add_count(text, text), public.count_visit(text, text), public.count_use(text), public.staff_numbers() from public, anon, authenticated, service_role;
grant execute on function public.count_visit(text, text) to anon, authenticated;
grant execute on function public.count_use(text), public.staff_numbers() to authenticated;

-- -----------------------------------------------------------------------------
-- 4. Questions to staff: a reference, a priority and somebody dealing with it
-- -----------------------------------------------------------------------------
alter table public.help_requests drop constraint help_requests_kind_check;
alter table public.help_requests add constraint help_requests_kind_check check (kind in ('loan', 'account', 'complaint', 'security', 'correction', 'membership'));
alter table public.help_requests
  add column ref text not null unique default public.make_reference('HLP'),
  add column priority text not null default 'normal' check (priority in ('normal', 'high')),
  add column assigned_to uuid references public.profiles (id) on delete set null;
create index help_requests_assigned_idx on public.help_requests (assigned_to);
update public.help_requests set priority = 'high' where kind = 'complaint';
grant select (ref) on public.help_requests to authenticated;

create function public.assign_help_request(p_id uuid, p_assigned_to uuid, p_priority text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_support_aal2() then raise exception 'staff with two-step sign-in only' using errcode = '42501'; end if;
  if p_assigned_to is not null and not exists (select 1 from public.staff_roles s where s.user_id = p_assigned_to) then raise exception 'choose a member of staff' using errcode = '22023'; end if;
  if p_priority is null or p_priority not in ('normal', 'high') then raise exception 'choose a priority' using errcode = '22023'; end if;
  update public.help_requests h set assigned_to = p_assigned_to, priority = p_priority where h.id = p_id and h.answered_at is null;
  if not found then raise exception 'this has already been answered' using errcode = 'P0002'; end if;
  perform public.write_audit('help.assigned', 'help:' || p_id, 'priority=' || p_priority);
end;
$$;
revoke all on function public.assign_help_request(uuid, uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.assign_help_request(uuid, uuid, text) to authenticated;

-- -----------------------------------------------------------------------------
-- 5. Functions that already exist
-- -----------------------------------------------------------------------------
alter table public.retention_periods drop constraint retention_periods_kind_check;
alter table public.retention_periods add constraint retention_periods_kind_check check (kind in
  ('loan_records', 'loan_records_negative', 'introductions', 'checks', 'reports', 'audit_log', 'notifications', 'invitations', 'emails', 'invitation_requests', 'pilot_list', 'past_loans', 'contact_messages', 'help_questions', 'complaints', 'applications', 'memberships'));
insert into public.retention_periods (kind) values ('memberships');

do $$
declare
  p record;
  src text;
begin
  for p in select * from (values
    -- Payment decides only whether new investors can find an operator, and only once billing is on.
    ('public.can_discover(uuid)', 'and public.member_approved(p_operator, ''operator'')', 'and public.member_approved(p_operator, ''operator'')
     and public.membership_covers(p_operator)'),
    ('public.may_discover(uuid, uuid)', 'and public.member_approved(p_operator, ''operator'')', 'and public.member_approved(p_operator, ''operator'')
     and public.membership_covers(p_operator)'),
    ('public.retention_due(text, interval)', '    when ''pilot_list'' then', '    when ''memberships'' then
      return query select m.id::text from public.memberships m where m.ended_at < cutoff;
    when ''pilot_list'' then'),
    ('public.run_retention()', '      when ''pilot_list'' then', '      when ''memberships'' then delete from public.memberships m where m.id = any (ids::uuid[]);
      when ''pilot_list'' then'),
    ('public.drop_unconfirmed()', '  delete from public.recent_views where', '  delete from public.sign_ins where first_at < now() - interval ''90 days'' and not exists (select 1 from auth.sessions x where x.id = session_id);
  -- Chose a plan and never went on to pay.
  delete from public.memberships m where m.state = ''started'' and m.provider_ref is null and m.started_at < now() - interval ''7 days'';
  -- A closed account that never paid, once the payment company has confirmed it stopped.
  delete from public.memberships m where m.first_paid_at is null and not m.tell_provider and public.is_closed(m.user_id);
  delete from public.recent_views where'),
    ('public.closed_accounts_after_insert()', '  delete from public.two_step_backup_codes b where b.user_id = new.user_id;', '  delete from public.two_step_backup_codes b where b.user_id = new.user_id;
  delete from public.sign_ins s where s.user_id = new.user_id;
  -- What was paid is kept for tax. Nothing more is taken: the server tells the payment company.
  delete from public.memberships m where m.user_id = new.user_id and m.first_paid_at is null and m.provider_ref is null;
  update public.memberships m set state = ''ended'', ended_at = now(), next_plan = null, tell_provider = m.provider_ref is not null where m.user_id = new.user_id and m.state <> ''ended'';'),
    -- Invoices outlive the login, so the id they point at has to stay.
    ('public.clean_up_queue()', 'where c.user_id in (g.operator_id, g.investor_id)) as needed)', 'where c.user_id in (g.operator_id, g.investor_id)) or exists (select 1 from public.memberships m where m.user_id = c.user_id) as needed)'),
    ('public.log_event(text, text, text)', '''mfa.enrolled'',', '''mfa.enrolled'', ''account.signed_out_others'', ''account.signed_out_everywhere'','),
    -- Signing a device out counts at once, also for somebody who copied its token.
    ('public.has_aal2()', '''aal2'', false)', '''aal2'', false) and public.session_open()'),
    ('public.is_staff_aal2()', '''aal2'', false)', '''aal2'', false) and public.session_open()'),
    ('public.is_support_aal2()', '''aal2'', false)', '''aal2'', false) and public.session_open()'),
    ('public.strong_session()', 'select public.has_aal2() or (', 'select public.has_aal2() or (public.session_open() and '),
    ('public.ask_for_help(text, text, uuid)', '(''loan'', ''account'', ''complaint'')', '(''loan'', ''account'', ''complaint'', ''security'', ''correction'', ''membership'')'),
    ('public.ask_for_help(text, text, uuid)', '(user_id, kind, deal_id, body) values (auth.uid(), p_kind, p_deal_id, body)', '(user_id, kind, deal_id, body, priority) values (auth.uid(), p_kind, p_deal_id, body, case when p_kind in (''complaint'', ''security'') then ''high'' else ''normal'' end)'),
    ('public.export_my_data()', '    ''help_requests'', (select coalesce(jsonb_agg(jsonb_build_object(', '    ''help_requests'', (select coalesce(jsonb_agg(jsonb_build_object(''reference'', h.ref, '),
    -- A second object: PostgreSQL takes a hundred arguments at most, and the first one is full.
    ('public.export_my_data()', 'from public.audit_log a where a.actor_id = me)', 'from public.audit_log a where a.actor_id = me)
  ) || jsonb_build_object(
    ''sign_ins'', (select coalesce(jsonb_agg(jsonb_build_object(''device'', s.device, ''signed_in_at'', s.first_at) order by s.first_at), ''[]'') from public.sign_ins s where s.user_id = me),
    ''memberships'', (select coalesce(jsonb_agg(jsonb_build_object(''reference'', m.ref, ''plan'', m.plan, ''monthly_price_in_pence_before_vat'', m.monthly_pence, ''state'', m.state, ''started_at'', m.started_at, ''free_trial_days'', m.trial_days, ''trial_ends_at'', m.trial_ends_at, ''first_paid_at'', m.first_paid_at, ''paid_until'', m.paid_until, ''cancels_on'', m.cancel_on, ''next_plan'', m.next_plan, ''ended_at'', m.ended_at, ''payment_company'', m.provider, ''their_reference'', m.provider_ref,
        ''what_they_told_us'', (select coalesce(jsonb_agg(jsonb_build_object(''what'', e.kind, ''happened_at'', e.happened_at, ''received_at'', e.received_at) order by e.happened_at), ''[]'') from public.billing_events e where e.membership_id = m.id),
        ''invoices'', (select coalesce(jsonb_agg(to_jsonb(i) - ''membership_id'' order by i.issued_at), ''[]'') from public.billing_invoices i where i.membership_id = m.id)) order by m.started_at), ''[]'') from public.memberships m where m.user_id = me)')
  ) v(fn, find, put) loop
    src := pg_get_functiondef(p.fn::regprocedure);
    if (length(src) - length(replace(src, p.find, ''))) / length(p.find) <> 1 then raise exception '% has changed near %', p.fn, left(p.find, 60); end if;
    execute replace(src, p.find, p.put);
  end loop;
end $$;

drop function public.help_queue();
create function public.help_queue()
returns table (id uuid, ref text, kind text, priority text, assigned_to uuid, body text, created_at timestamptz, member_id uuid, member_name text, deal_id uuid, deal_title text, answer text, answered_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_support_aal2() then raise exception 'staff with two-step sign-in only' using errcode = '42501'; end if;
  return query
    select h.id, h.ref, h.kind, h.priority, h.assigned_to, h.body, h.created_at, h.user_id, p.full_name, h.deal_id, d.title, h.answer, h.answered_at
      from public.help_requests h left join public.profiles p on p.id = h.user_id left join public.deals d on d.id = h.deal_id
     order by h.answered_at desc nulls first, h.priority, h.created_at limit 200;
end;
$$;
revoke all on function public.help_queue() from public, anon, authenticated, service_role;
grant execute on function public.help_queue() to authenticated;

-- A member could not read their own email choices: the rule used a function members may not call.
drop policy email_choices_own on public.email_choices;
create policy email_choices_own on public.email_choices for select to authenticated using (user_id = (select auth.uid()) and (select public.strong_session()));
