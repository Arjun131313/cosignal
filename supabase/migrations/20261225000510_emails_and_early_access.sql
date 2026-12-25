-- =============================================================================
-- Cosignal: a queue for emails, and a proper way in for people with no account.
--
--   1. Emails wait in email_outbox and are sent by the server. The
--      'email_sending' switch starts off: while it is off nothing is queued, so
--      nothing old goes out the day it is turned on. Once an email is sent or
--      given up on, its address and contents are wiped.
--   2. Members choose how alerts reach them by email. An email says what sort of
--      thing happened, never who, how much or what was written.
--   3. An application for early access (invitation_requests) has a reference and
--      a private link, which confirms the address, shows where it has got to and
--      withdraws it. Opening the link changes nothing: a button does.
--   4. An invitation can belong to one email address, can be sent again, and can
--      say why it does not work. A code is still the fallback.
--   5. The marketing list is separate from applications, and nobody is on it
--      until they have confirmed their address.
--   6. Messages from the contact form have a reference and somebody looking after them.
-- =============================================================================

do $$
declare def text;
begin
  def := (select pg_get_constraintdef(oid) from pg_constraint where conname = 'platform_switches_key_check');
  if strpos(def, '''listings''::text') = 0 then raise exception 'platform_switches_key_check: place to add email_sending not found'; end if;
  alter table public.platform_switches drop constraint platform_switches_key_check;
  execute 'alter table public.platform_switches add constraint platform_switches_key_check ' || replace(def, '''listings''::text', '''listings''::text, ''email_sending''::text');
  def := (select pg_get_constraintdef(oid) from pg_constraint where conname = 'retention_periods_kind_check');
  if strpos(def, '''invitations''::text') = 0 then raise exception 'retention_periods_kind_check: place to add emails not found'; end if;
  alter table public.retention_periods drop constraint retention_periods_kind_check;
  execute 'alter table public.retention_periods add constraint retention_periods_kind_check ' || replace(def, '''invitations''::text', '''invitations''::text, ''emails''::text');
end;
$$;
insert into public.platform_switches (key) values ('email_sending');
insert into public.retention_periods (kind, keep_for) values ('emails', '3 months'); -- a draft, switched off like the rest

-- -----------------------------------------------------------------------------
-- 1. The queue
-- -----------------------------------------------------------------------------
create table public.email_outbox (
  id         uuid primary key default gen_random_uuid(),
  kind       text not null check (kind ~ '^[a-z_]{3,40}$'),
  member_id  uuid references public.profiles (id) on delete cascade,
  to_email   text check (char_length(to_email) between 3 and 254), -- only for someone with no account
  details    jsonb not null default '{}',
  status     text not null default 'waiting' check (status in ('waiting', 'sending', 'sent', 'failed')),
  attempts   integer not null default 0,
  problem    text check (char_length(problem) <= 200),
  send_after timestamptz not null default now(),
  taken_at   timestamptz,
  created_at timestamptz not null default now(),
  sent_at    timestamptz,
  constraint email_has_somebody_to_go_to check (status in ('sent', 'failed') or num_nonnulls(member_id, to_email) = 1),
  constraint email_wiped_when_finished check (status not in ('sent', 'failed') or (to_email is null and details = '{}'))
);
create index email_outbox_waiting_idx on public.email_outbox (send_after) where status in ('waiting', 'sending');
create index email_outbox_member_idx on public.email_outbox (member_id, created_at desc);
comment on table public.email_outbox is
  'Emails to send. Server only. The address and contents are wiped once an email is sent or given up on.';
alter table public.email_outbox enable row level security;
revoke all on table public.email_outbox from public, anon, authenticated, service_role;

create or replace function public.email_open()
returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce((select s.enabled from public.platform_switches s where s.key = 'email_sending'), false); $$;

-- For the page where a member chooses. Says nothing about anybody.
create or replace function public.emails_on()
returns boolean language sql stable security definer set search_path = ''
as $$ select public.strong_session() and public.email_open(); $$;

create or replace function public.queue_email(p_kind text, p_member uuid, p_to text, p_details jsonb default '{}')
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.email_open() then return; end if;
  insert into public.email_outbox (kind, member_id, to_email, details) values (p_kind, p_member, case when p_member is null then p_to end, coalesce(p_details, '{}'));
end;
$$;

-- Hands out the next few, so that two runs at once never take the same one. One
-- that was taken ten minutes ago and never finished is handed out again; its id
-- is the email service's key against sending twice.
create or replace function public.take_emails(p_limit integer default 20)
returns table (id uuid, kind text, to_email text, first_name text, details jsonb)
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.email_open() then return; end if;
  return query
    with next as (
      select e.id from public.email_outbox e
       where (e.status = 'waiting' and e.send_after <= now()) or (e.status = 'sending' and e.taken_at < now() - interval '10 minutes')
       order by e.send_after limit least(greatest(p_limit, 1), 50) for update skip locked
    ), taken as (
      update public.email_outbox e set status = 'sending', taken_at = now(), attempts = e.attempts + 1 from next where e.id = next.id returning e.*
    )
    select t.id, t.kind, coalesce(t.to_email, u.email::text), coalesce(split_part(btrim(p.full_name), ' ', 1), ''), t.details
      from taken t left join auth.users u on u.id = t.member_id left join public.profiles p on p.id = t.member_id;
end;
$$;

create or replace function public.finish_email(p_id uuid, p_sent boolean, p_problem text default null, p_give_up boolean default false)
returns void language plpgsql security definer set search_path = ''
as $$
declare e public.email_outbox%rowtype;
begin
  select * into e from public.email_outbox x where x.id = p_id and x.status = 'sending' for update;
  if not found then return; end if;
  if p_sent then
    update public.email_outbox set status = 'sent', sent_at = now(), to_email = null, details = '{}', problem = null where id = p_id;
  elsif p_give_up or e.attempts >= 5 then
    update public.email_outbox set status = 'failed', to_email = null, details = '{}', problem = left(p_problem, 200) where id = p_id;
  else
    update public.email_outbox set status = 'waiting', problem = left(p_problem, 200), send_after = now() + interval '5 minutes' * power(3, e.attempts - 1) where id = p_id;
  end if;
end;
$$;

-- Anybody can type somebody else's address into a form, so an address with no
-- account gets three such emails a day and ten in 30 days, whichever forms are
-- used. Only a fingerprint of the address is kept, for those 30 days.
create table public.unasked_emails (
  address_hash text not null,
  at           timestamptz not null default now()
);
create index unasked_emails_idx on public.unasked_emails (address_hash, at);
comment on table public.unasked_emails is 'How often a form has made us email an address with no account. Server only. Fingerprints, not addresses, for 30 days.';
alter table public.unasked_emails enable row level security;
revoke all on table public.unasked_emails from public, anon, authenticated, service_role;

create or replace function public.may_email_stranger(p_email text)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare h text := encode(sha256(convert_to(lower(p_email), 'UTF8')), 'hex');
begin
  if not public.email_open() then return false; end if;
  perform pg_advisory_xact_lock(hashtext('unasked:' || h));
  if (select count(*) >= 10 or count(*) filter (where x.at > now() - interval '1 day') >= 3
        from public.unasked_emails x where x.address_hash = h and x.at > now() - interval '30 days') then return false; end if;
  insert into public.unasked_emails (address_hash) values (h);
  return true;
end;
$$;

-- One plain address: no display name, no second address, nothing a spreadsheet would run.
create or replace function public.plain_email(p_email text)
returns boolean language sql immutable set search_path = ''
as $$ select coalesce(char_length(p_email) between 3 and 254 and p_email ~ '^[a-z0-9][a-z0-9._%+''-]*@[a-z0-9-]+(\.[a-z0-9-]+)+$', false); $$;

-- For staff: how the queue is doing, with nobody named.
create or replace function public.email_health()
returns table (waiting bigint, sent_today bigint, failed_this_week bigint, oldest_waiting timestamptz, last_problem text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_staff_aal2() then raise exception 'staff with two-step sign-in only' using errcode = '42501'; end if;
  return query select
    count(*) filter (where e.status in ('waiting', 'sending')),
    count(*) filter (where e.status = 'sent' and e.sent_at > now() - interval '1 day'),
    count(*) filter (where e.status = 'failed' and e.created_at > now() - interval '7 days'),
    min(e.created_at) filter (where e.status in ('waiting', 'sending')),
    (select x.problem from public.email_outbox x where x.problem is not null order by x.taken_at desc nulls last limit 1)
  from public.email_outbox e;
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. Alerts by email, as the member chose
-- -----------------------------------------------------------------------------
create table public.email_choices (
  user_id       uuid primary key references public.profiles (id) on delete cascade,
  how_often     text not null default 'immediate' check (how_often in ('immediate', 'daily', 'weekly', 'never')),
  introductions boolean not null default true,
  messages      boolean not null default true,
  loans         boolean not null default true,
  discovery     boolean not null default true,
  updated_at    timestamptz not null default now()
);
comment on table public.email_choices is
  'How a member wants alerts by email. No row means straight away. Security and membership emails always go.';
alter table public.email_choices enable row level security;
create policy email_choices_own on public.email_choices for select to authenticated using (user_id = (select public.member_uid()));
revoke all on table public.email_choices from public, anon, authenticated, service_role;
grant select on public.email_choices to authenticated;

create or replace function public.save_email_choices(p_how_often text, p_introductions boolean, p_messages boolean, p_loans boolean, p_discovery boolean)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.strong_session() then raise exception 'sign in again to change this' using errcode = '42501'; end if;
  if p_how_often is null or p_how_often not in ('immediate', 'daily', 'weekly', 'never') or num_nulls(p_introductions, p_messages, p_loans, p_discovery) > 0 then
    raise exception 'choose how often' using errcode = '22023';
  end if;
  insert into public.email_choices as c (user_id, how_often, introductions, messages, loans, discovery)
  values (auth.uid(), p_how_often, p_introductions, p_messages, p_loans, p_discovery)
  on conflict (user_id) do update set how_often = excluded.how_often, introductions = excluded.introductions, messages = excluded.messages,
    loans = excluded.loans, discovery = excluded.discovery, updated_at = now();
end;
$$;

-- 'account' always goes: checks, sign-in, reports and what staff decided.
create or replace function public.alert_group(p_kind text)
returns text language sql immutable set search_path = ''
as $$
  select case
    when p_kind in ('introduction_message', 'loan_message') then 'messages'
    when p_kind like 'introduction\_%' and p_kind <> 'introduction_ended_by_staff' then 'introductions'
    when p_kind like 'loan\_step\_%' or p_kind in ('deal_update', 'monthly_drafts', 'repayment_plan', 'repayment_due', 'extension_asked', 'extension_withdrawn', 'extension_accepted', 'extension_refused',
      'security_recorded', 'company_changed', 'review_waiting', 'review_received', 'loan_joined', 'loan_name_changed', 'loan_terms_changed') then 'loans'
    when p_kind like 'new\_%' then 'discovery'
    else 'account' end;
$$;

-- One email for each kind of alert that has not gone yet, so ten messages are one email.
create or replace function public.email_new_alert()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  c public.email_choices%rowtype;
  g text := public.alert_group(new.kind);
begin
  if not public.email_open() then return null; end if;
  select * into c from public.email_choices x where x.user_id = new.user_id;
  if g <> 'account' and found and (c.how_often <> 'immediate'
      or not case g when 'introductions' then c.introductions when 'messages' then c.messages when 'loans' then c.loans else c.discovery end) then
    return null;
  end if;
  if exists (select 1 from public.email_outbox e where e.member_id = new.user_id and e.kind = 'alert' and e.status = 'waiting' and e.details ->> 'alert' = new.kind) then return null; end if;
  perform public.queue_email('alert', new.user_id, null, jsonb_build_object('alert', new.kind));
  return null;
end;
$$;
create trigger notifications_email after insert on public.notifications for each row execute function public.email_new_alert();

-- Run each night. Unread alerts only, as totals. Weekly ones go on Mondays.
create or replace function public.queue_summaries()
returns integer language plpgsql security definer set search_path = ''
as $$
declare
  r record;
  n integer := 0;
begin
  if not public.email_open() then return 0; end if;
  for r in
    select c.user_id, c.how_often, count(a.id) as alerts
      from public.email_choices c
      join public.notifications a on a.user_id = c.user_id and a.read_at is null
       and a.created_at > now() - case c.how_often when 'daily' then interval '1 day' else interval '7 days' end
       and case public.alert_group(a.kind) when 'introductions' then c.introductions when 'messages' then c.messages when 'loans' then c.loans when 'discovery' then c.discovery else false end
     where (c.how_often = 'daily' or (c.how_often = 'weekly' and extract(isodow from now() at time zone 'Europe/London') = 1))
       and not public.is_closed(c.user_id) and not public.is_suspended(c.user_id)
       and not exists (select 1 from public.email_outbox e where e.member_id = c.user_id and e.kind = 'summary' and e.created_at > now() - interval '20 hours')
     group by c.user_id, c.how_often
  loop
    perform public.queue_email('summary', r.user_id, null, jsonb_build_object('alerts', r.alerts, 'how_often', r.how_often));
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- -----------------------------------------------------------------------------
-- 3. Applying for early access
-- -----------------------------------------------------------------------------
-- No letters or numbers that look alike when read out on the phone.
create or replace function public.make_reference(p_prefix text)
returns text language sql volatile set search_path = ''
as $$
  select p_prefix || '-' || string_agg(substr('23456789ABCDEFGHJKMNPQRSTUVWXYZ', 1 + (get_byte(b.x, i) % 31), 1), '' order by i)
    from (select decode(md5(gen_random_uuid()::text), 'hex') as x) b, generate_series(0, 7) i;
$$;
create or replace function public.make_link_code()
returns text language sql volatile set search_path = ''
as $$ select upper(substr(md5(gen_random_uuid()::text || gen_random_uuid()::text), 1, 16)); $$;

alter table public.invitation_requests
  add column reference    text not null unique default public.make_reference('APP'),
  add column name         text not null default '' check (char_length(name) <= 80),
  add column link_hash    text unique,
  add column kept_hash    text unique, -- the link they confirmed with, which goes on working
  add column emailed_at   timestamptz,
  add column confirmed_at timestamptz,
  add column times_asked  integer not null default 1,
  add column assigned_to  uuid references public.profiles (id) on delete set null,
  add column staff_note   text not null default '' check (char_length(staff_note) <= 1000),
  add column invite_id    uuid references public.beta_invites (id) on delete set null;
comment on table public.invitation_requests is
  'Applications for early access. Read by staff only. Deleted when withdrawn, when staff say no, or when the person joins.';
revoke select on public.invitation_requests from authenticated;
grant select (id, email, side, about, created_at, invited_at, reference, name, confirmed_at, times_asked, assigned_to, staff_note, invite_id) on public.invitation_requests to authenticated; -- rows are staff only

-- We cannot check an address without sending an email, so nothing opens before emails do.
create or replace function public.invitation_requests_open()
returns boolean language sql stable security definer set search_path = ''
as $$
  select public.email_open()
     and exists (select 1 from public.platform_switches s where s.key = 'invitation_requests' and s.enabled)
     and exists (select 1 from public.retention_periods p where p.kind = 'invitation_requests' and p.enabled and p.keep_for is not null);
$$;

drop function public.request_invitation(text, text, text);
create or replace function public.request_invitation(p_email text, p_side text, p_about text, p_name text default '')
returns void language plpgsql security definer set search_path = ''
as $$
declare
  e text := lower(btrim(coalesce(p_email, '')));
  words text := btrim(coalesce(p_about, ''));
  who text := btrim(coalesce(p_name, ''));
  member uuid;
  r public.invitation_requests%rowtype;
  code text;
begin
  if not public.invitation_requests_open() then raise exception 'applications are not open yet' using errcode = '42501'; end if;
  if not public.plain_email(e) then raise exception 'enter a valid email address' using errcode = '22023'; end if;
  if p_side is null or p_side not in ('investor', 'operator') then raise exception 'choose a role' using errcode = '22023'; end if;
  if char_length(words) > 500 then raise exception 'use 500 characters or fewer' using errcode = '22023'; end if;
  if char_length(who) > 80 then raise exception 'use 80 characters or fewer for your name' using errcode = '22023'; end if;
  -- One at a time, so the limit holds.
  perform pg_advisory_xact_lock(hashtext('invitation_requests'));
  delete from public.invitation_request_attempts a where a.at < now() - interval '1 hour';
  if (select count(*) from public.invitation_request_attempts) >= 60 then
    raise exception 'too many requests just now, try again in an hour' using errcode = '54000';
  end if;
  insert into public.invitation_request_attempts default values;

  -- Said to nobody on the page. The owner of the address is told by email, once a day at most.
  select u.id into member from auth.users u where lower(u.email) = e;
  if member is not null then
    if not public.is_closed(member) and not exists (select 1 from public.email_outbox o where o.member_id = member and o.kind = 'already_member' and o.created_at > now() - interval '1 day') then
      perform public.queue_email('already_member', member, null);
    end if;
    return;
  end if;

  select * into r from public.invitation_requests x where x.email = e for update;
  if not found then
    insert into public.invitation_requests (email, side, about, name) values (e, p_side, words, who) returning * into r;
  else
    -- Anybody can type an address, so asking again changes nothing its owner has
    -- confirmed. If the invitation ran out, it is a fresh application.
    update public.invitation_requests x set times_asked = x.times_asked + 1,
        side = case when r.confirmed_at is null or r.invited_at < now() - interval '14 days' then p_side else x.side end,
        about = case when r.confirmed_at is null or r.invited_at < now() - interval '14 days' then words else x.about end,
        name = case when r.confirmed_at is null or r.invited_at < now() - interval '14 days' then who else x.name end,
        confirmed_at = case when r.invited_at < now() - interval '14 days' then null else x.confirmed_at end,
        kept_hash = case when r.invited_at < now() - interval '14 days' then null else x.kept_hash end,
        created_at = case when r.invited_at < now() - interval '14 days' then now() else x.created_at end,
        invited_at = case when r.invited_at < now() - interval '14 days' then null else x.invited_at end
     where x.id = r.id returning * into r;
  end if;
  if (r.emailed_at is null or r.emailed_at < now() - interval '10 minutes') and public.may_email_stranger(e) then
    code := public.make_link_code();
    update public.invitation_requests set link_hash = public.invite_code_hash(code), emailed_at = now() where id = r.id;
    perform public.queue_email(case when r.confirmed_at is null then 'confirm_application' else 'application_link' end, null, e, jsonb_build_object('code', code, 'reference', r.reference));
  end if;
end;
$$;

-- What the private link shows. Reading it changes nothing, so an email program
-- that opens links to check them does no harm.
create or replace function public.my_early_access(p_code text)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('reference', r.reference, 'side', r.side, 'applied_at', r.created_at,
           'state', case when r.confirmed_at is null then 'unconfirmed' when r.invited_at is null then 'waiting' else 'invited' end)
    from public.invitation_requests r where public.invite_code_hash(p_code) in (r.link_hash, r.kept_hash);
$$;

create or replace function public.confirm_early_access(p_code text)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare r public.invitation_requests%rowtype;
begin
  update public.invitation_requests x set confirmed_at = now(), kept_hash = x.link_hash
   where x.link_hash = public.invite_code_hash(p_code) and x.confirmed_at is null returning * into r;
  if found then
    perform public.queue_email('application_received', null, r.email, jsonb_build_object('code', upper(regexp_replace(p_code, '[^0-9a-fA-F]', '', 'g')), 'reference', r.reference));
    return true;
  end if;
  return exists (select 1 from public.invitation_requests x where public.invite_code_hash(p_code) in (x.link_hash, x.kept_hash));
end;
$$;

create or replace function public.withdraw_early_access(p_code text)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare r public.invitation_requests%rowtype;
begin
  delete from public.invitation_requests x where public.invite_code_hash(p_code) in (x.link_hash, x.kept_hash) returning * into r;
  if not found then return false; end if;
  -- The invitation goes too, and so does any email still waiting.
  update public.beta_invites b set revoked_at = now(), email = null where b.id = r.invite_id and b.used_at is null and b.revoked_at is null;
  delete from public.email_outbox o where o.to_email = r.email and o.status = 'waiting';
  perform public.write_audit('invite.request_withdrawn', 'invitation_request:' || r.id, null);
  return true;
end;
$$;

-- Everybody on the staff side, to choose who looks after something.
create or replace function public.staff_names()
returns table (user_id uuid, full_name text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_support_aal2() then raise exception 'staff with two-step sign-in only' using errcode = '42501'; end if;
  return query select distinct p.id, p.full_name from public.staff_roles s join public.profiles p on p.id = s.user_id order by 2;
end;
$$;

create or replace function public.update_invitation_request(p_request_id uuid, p_assigned_to uuid, p_note text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_staff_aal2() then raise exception 'staff with two-step sign-in only' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p_note, ''))) > 1000 then raise exception 'use 1,000 characters or fewer' using errcode = '22023'; end if;
  if p_assigned_to is not null and not exists (select 1 from public.staff_roles s where s.user_id = p_assigned_to and s.role in ('admin', 'reviewer')) then
    raise exception 'choose a member of staff' using errcode = '22023';
  end if;
  update public.invitation_requests set assigned_to = p_assigned_to, staff_note = btrim(coalesce(p_note, '')) where id = p_request_id;
  if not found then raise exception 'this application is no longer here' using errcode = 'P0002'; end if;
  perform public.write_audit('invite.request_updated', 'invitation_request:' || p_request_id, null);
end;
$$;

-- -----------------------------------------------------------------------------
-- 4. Invitations that belong to an email address
-- -----------------------------------------------------------------------------
alter table public.beta_invites
  add column email       text check (char_length(email) between 3 and 254 and email = lower(email)),
  add column replaced_by uuid references public.beta_invites (id) on delete set null;
comment on column public.beta_invites.email is 'When set, only this address can use the invitation. Wiped once it is used, withdrawn or replaced.';
grant select (email, replaced_by) on public.beta_invites to authenticated; -- rows are staff only

-- When an invitation stops being for an address, an email about it that has not gone yet goes too.
create or replace function public.drop_invitation_email()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.email_outbox o where o.to_email = old.email and o.kind = 'invitation' and o.status = 'waiting';
  return null;
end;
$$;
create trigger beta_invites_drop_email after update of email on public.beta_invites for each row
  when (old.email is not null and new.email is null) execute function public.drop_invitation_email();

drop function public.create_beta_invite(text, text);
create or replace function public.create_beta_invite(p_label text, p_side text, p_email text default null)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  code text;
  new_id uuid;
  e text := nullif(lower(btrim(coalesce(p_email, ''))), '');
begin
  if not public.is_staff_aal2() then raise exception 'staff with two-step sign-in only' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p_label, ''))) not between 1 and 80 then raise exception 'give the invitation a label of up to 80 characters' using errcode = '22023'; end if;
  if p_side is null or p_side not in ('investor', 'operator', 'builder') then raise exception 'choose a role' using errcode = '22023'; end if;
  if e is not null and not public.plain_email(e) then raise exception 'enter a valid email address' using errcode = '22023'; end if;
  code := public.make_link_code();
  insert into public.beta_invites (code_hash, label, side, email) values (public.invite_code_hash(code), btrim(p_label), p_side, e) returning id into new_id;
  if e is not null then perform public.queue_email('invitation', null, e, jsonb_build_object('code', code, 'side', p_side)); end if;
  perform public.write_audit('invite.created', 'invite:' || new_id, 'side=' || p_side || case when e is null then '' else ', for one address' end);
  return regexp_replace(code, '(.{4})(.{4})(.{4})(.{4})', '\1-\2-\3-\4');
end;
$$;

-- A new code in place of an old one. The old one stops working at once.
create or replace function public.reissue_beta_invite(p_invite_id uuid)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  old public.beta_invites%rowtype;
  code text;
  new_id uuid;
begin
  if not public.is_staff_aal2() then raise exception 'staff with two-step sign-in only' using errcode = '42501'; end if;
  select * into old from public.beta_invites b where b.id = p_invite_id for update;
  if not found or old.used_at is not null or old.revoked_at is not null or old.from_loan then
    raise exception 'only an unused invitation can be replaced' using errcode = 'P0002';
  end if;
  update public.beta_invites set revoked_at = now(), email = null where id = old.id;
  code := public.create_beta_invite(old.label, old.side, old.email);
  select b.id into new_id from public.beta_invites b where b.code_hash = public.invite_code_hash(code);
  update public.beta_invites set replaced_by = new_id where id = old.id;
  update public.invitation_requests set invite_id = new_id, invited_at = now() where invite_id = old.id;
  perform public.write_audit('invite.replaced', 'invite:' || old.id, 'invite:' || new_id);
  return code;
end;
$$;

-- Why a code works or does not, for whoever holds it. Holding it is the proof:
-- nobody can guess 16 characters. Opening the link never uses it up.
create or replace function public.invitation_state(p_code text, p_email text default null)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  h text := public.invite_code_hash(p_code);
  b public.beta_invites%rowtype;
begin
  select * into b from public.beta_invites x where x.code_hash = h;
  if found and not b.from_loan then
    return jsonb_build_object('for', 'membership', 'side', b.side, 'expires_at', b.expires_at,
      'state', case when b.used_at is not null then 'used' when b.replaced_by is not null then 'replaced' when b.revoked_at is not null then 'withdrawn'
                    when b.expires_at <= now() then 'expired'
                    when b.email is not null and nullif(btrim(coalesce(p_email, '')), '') is not null and lower(btrim(p_email)) <> b.email then 'wrong_email' else 'ready' end,
      'email_hint', case when b.used_at is null and b.revoked_at is null then regexp_replace(b.email, '^(.)[^@]*@', '\1…@') end);
  end if;
  if public.loan_code_opens_account(h) is not null then return jsonb_build_object('for', 'loan', 'side', 'investor', 'state', 'ready'); end if;
  if public.past_loans_code_opens_account(h) is not null then return jsonb_build_object('for', 'past-loans', 'side', 'investor', 'state', 'ready'); end if;
  return jsonb_build_object('state', 'unknown');
end;
$$;

-- Someone who already has an account: the invitation adds the role it is for and
-- nothing else. Approval still comes from the checks.
create or replace function public.accept_invitation(p_code text)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  b public.beta_invites%rowtype;
begin
  if me is null or not public.strong_session() then raise exception 'finish signing in first' using errcode = '42501'; end if;
  select * into b from public.beta_invites x where x.code_hash = public.invite_code_hash(p_code) and x.used_at is null and x.revoked_at is null and x.expires_at > now() for update;
  if not found then raise exception 'this invitation has been used, withdrawn or has run out' using errcode = 'P0002'; end if;
  if b.email is not null and not exists (select 1 from auth.users u where u.id = me and lower(u.email) = b.email) then
    raise exception 'this invitation was sent to a different email address' using errcode = '42501';
  end if;
  insert into public.member_roles (user_id, role) values (me, b.side) on conflict do nothing;
  update public.beta_invites set used_at = now(), used_by = me, email = null where id = b.id;
  perform public.write_audit('invite.accepted', 'invite:' || b.id, 'side=' || b.side);
  return b.side;
end;
$$;

-- Yes makes an invitation for that address and emails it; the code is shown as a fallback. No deletes the application.
create or replace function public.answer_invitation_request(p_request_id uuid, p_invite boolean)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  asked public.invitation_requests%rowtype;
  code text;
begin
  if not public.is_staff_aal2() then raise exception 'staff with two-step sign-in only' using errcode = '42501'; end if;
  if p_invite is null then raise exception 'choose yes or no' using errcode = '22023'; end if;
  select * into asked from public.invitation_requests r where r.id = p_request_id for update;
  if not found or (p_invite and asked.invited_at is not null) then raise exception 'this request has already been answered' using errcode = 'P0002'; end if;
  if p_invite then
    if asked.confirmed_at is null then raise exception 'they have not confirmed their email address yet' using errcode = '22023'; end if;
    code := public.create_beta_invite('Application ' || asked.reference, asked.side, asked.email);
    update public.invitation_requests set invited_at = now(), invite_id = (select b.id from public.beta_invites b where b.code_hash = public.invite_code_hash(code)) where id = asked.id;
    perform public.write_audit('invite.request_accepted', 'invitation_request:' || asked.id, null);
    return code;
  end if;
  update public.beta_invites b set revoked_at = now(), email = null where b.id = asked.invite_id and b.used_at is null and b.revoked_at is null;
  delete from public.email_outbox o where o.to_email = asked.email and o.status = 'waiting';
  if asked.confirmed_at is not null and asked.invited_at is null then
    perform public.queue_email('application_declined', null, asked.email, jsonb_build_object('reference', asked.reference));
  end if;
  delete from public.invitation_requests where id = asked.id;
  perform public.write_audit('invite.request_deleted', 'invitation_request:' || asked.id, null);
  return null;
end;
$$;

-- -----------------------------------------------------------------------------
-- 5. The marketing list: nobody is on it until they confirm
-- -----------------------------------------------------------------------------
alter table public.discovery_waitlist
  add column link_hash    text,
  add column emailed_at   timestamptz,
  add column confirmed_at timestamptz;
create index discovery_waitlist_link_idx on public.discovery_waitlist (link_hash);

create or replace function public.pilot_list_open()
returns boolean language sql stable security definer set search_path = ''
as $$
  select public.email_open()
     and exists (select 1 from public.platform_switches s where s.key = 'pilot_list' and s.enabled)
     and exists (select 1 from public.retention_periods p where p.kind = 'pilot_list' and p.enabled and p.keep_for is not null);
$$;

-- Called at the end of joining. Somebody who never got the first email can ask
-- again after ten minutes; somebody already on the list hears nothing new.
create or replace function public.email_list_link(p_email text)
returns void language plpgsql security definer set search_path = ''
as $$
declare code text;
begin
  if not exists (select 1 from public.discovery_waitlist w where w.email = p_email and w.confirmed_at is null) then return; end if;
  if exists (select 1 from public.discovery_waitlist w where w.email = p_email and w.emailed_at > now() - interval '10 minutes') then
    update public.discovery_waitlist w set link_hash = (select x.link_hash from public.discovery_waitlist x where x.email = p_email and x.link_hash is not null order by x.emailed_at desc limit 1)
     where w.email = p_email and w.link_hash is null;
    return;
  end if;
  if not public.may_email_stranger(p_email) then return; end if;
  code := public.make_link_code();
  update public.discovery_waitlist w set link_hash = public.invite_code_hash(code), emailed_at = now() where w.email = p_email and w.confirmed_at is null;
  perform public.queue_email('confirm_list', null, p_email, jsonb_build_object('code', code));
end;
$$;

create or replace function public.confirm_list(p_code text)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  update public.discovery_waitlist w set confirmed_at = coalesce(w.confirmed_at, now()) where w.link_hash = public.invite_code_hash(p_code);
  return found;
end;
$$;
create or replace function public.leave_list(p_code text)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.discovery_waitlist w where w.email in (select x.email from public.discovery_waitlist x where x.link_hash = public.invite_code_hash(p_code));
  return found;
end;
$$;

drop function public.pilot_list_totals();
create or replace function public.pilot_list_totals()
returns table (side text, total bigint, last_week bigint, unconfirmed bigint)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_staff_aal2() then raise exception 'staff with two-step sign-in only' using errcode = '42501'; end if;
  return query
    select s.side, count(w.id) filter (where w.confirmed_at is not null), count(w.id) filter (where w.confirmed_at > now() - interval '7 days'), count(w.id) filter (where w.confirmed_at is null)
    from (values ('lender'), ('operator')) as s(side)
    left join public.discovery_waitlist w on w.side = s.side
    group by s.side order by s.side;
end;
$$;

-- Run each night, whether or not emails are on: an address nobody confirmed
-- within a week is not ours to keep, nor is one on an invitation that ran out.
-- An email still waiting after two days is given up on, so nothing old goes out
-- when emails are switched back on.
create or replace function public.drop_unconfirmed()
returns integer language plpgsql security definer set search_path = ''
as $$
declare a integer; b integer;
begin
  delete from public.invitation_requests r where r.confirmed_at is null and r.created_at < now() - interval '7 days';
  get diagnostics a = row_count;
  delete from public.discovery_waitlist w where w.confirmed_at is null and w.consented_at < now() - interval '7 days';
  get diagnostics b = row_count;
  update public.beta_invites i set email = null where i.email is not null and i.expires_at < now();
  update public.email_outbox o set status = 'failed', to_email = null, details = '{}', problem = 'waited too long' where o.status in ('waiting', 'sending') and o.created_at < now() - interval '2 days';
  delete from public.unasked_emails x where x.at < now() - interval '30 days';
  return a + b;
end;
$$;

-- -----------------------------------------------------------------------------
-- 6. Enquiries: a reference, more subjects, and somebody looking after each one
-- -----------------------------------------------------------------------------
alter table public.contact_messages drop constraint contact_messages_topic_check;
alter table public.contact_messages add constraint contact_messages_topic_check check (topic in
  ('General question', 'Joining as an investor', 'Joining as an operator', 'My application', 'Signing in or my account', 'A company or business check', 'A loan record', 'A technical problem', 'Privacy or my data', 'A complaint', 'Something else'));
alter table public.contact_messages
  add column reference   text not null unique default public.make_reference('ENQ'),
  add column assigned_to uuid references public.profiles (id) on delete set null;

drop function public.send_contact_message(text, text, text);
create or replace function public.send_contact_message(p_email text, p_topic text, p_body text)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  e text := lower(btrim(coalesce(p_email, '')));
  words text := btrim(coalesce(p_body, ''));
  ref text;
begin
  if not public.contact_form_open() then raise exception 'sign in to send us a message' using errcode = '42501'; end if;
  -- A member's address comes from their login, so nobody can write as someone else.
  if me is not null then select lower(u.email) into e from auth.users u where u.id = me; end if;
  if e is null or (me is null and not public.plain_email(e)) then raise exception 'enter a valid email address' using errcode = '22023'; end if;
  if p_topic is null or p_topic not in ('General question', 'Joining as an investor', 'Joining as an operator', 'My application', 'Signing in or my account', 'A company or business check', 'A loan record', 'A technical problem', 'Privacy or my data', 'A complaint', 'Something else') then
    raise exception 'choose what it is about' using errcode = '22023';
  end if;
  if char_length(words) not between 10 and 3000 then raise exception 'write your message in 10 to 3,000 characters' using errcode = '22023'; end if;
  -- One at a time, so the limits hold.
  perform pg_advisory_xact_lock(hashtext('contact_messages'));
  -- Members and visitors are counted apart, so a visitor cannot use up a member's messages.
  if (select count(*) from public.contact_messages c where c.created_at > now() - interval '1 hour'
        and case when me is null then c.member_id is null and c.email = e else c.member_id = me end) >= 5
     or (me is null and (select count(*) from public.contact_messages c where c.member_id is null and c.created_at > now() - interval '1 hour') >= 60) then
    raise exception 'too many messages just now, try again in an hour' using errcode = '54000';
  end if;
  insert into public.contact_messages (member_id, email, topic, body) values (me, e, p_topic, words) returning reference into ref;
  -- The reference only. Never the message: a visitor may have typed somebody else's address.
  if me is not null or public.may_email_stranger(e) then perform public.queue_email('enquiry_received', me, e, jsonb_build_object('reference', ref)); end if;
  return ref;
end;
$$;

create or replace function public.assign_contact_message(p_message_id uuid, p_assigned_to uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_support_aal2() then raise exception 'staff with two-step sign-in only' using errcode = '42501'; end if;
  if p_assigned_to is not null and not exists (select 1 from public.staff_roles s where s.user_id = p_assigned_to) then raise exception 'choose a member of staff' using errcode = '22023'; end if;
  update public.contact_messages set assigned_to = p_assigned_to where id = p_message_id and status = 'open';
  if not found then raise exception 'this message has already been answered' using errcode = 'P0002'; end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- Edits in place, so nothing else in these functions can change by accident.
-- -----------------------------------------------------------------------------
do $$
declare
  x record;
  def text;
begin
  for x in select * from (values
    ('public.handle_new_user()', 'set used_at = now(), used_by = new.id
   where i.code_hash = given_hash', 'set used_at = now(), used_by = new.id, email = null
   where i.code_hash = given_hash and (i.email is null or i.email = lower(new.email))'),
    -- Once anybody may sign up, the role they chose. Never a staff role, and never an approval.
    ('public.handle_new_user()', 'raise exception ''sign-up is by invitation only'' using errcode = ''42501'';', 'raise exception ''sign-up is by invitation only'' using errcode = ''42501'';
  elsif new.raw_user_meta_data ->> ''role'' in (''investor'', ''operator'') then
    insert into public.member_roles (user_id, role) values (new.id, new.raw_user_meta_data ->> ''role'');'),
    ('public.revoke_beta_invite(uuid)', 'set revoked_at = now()', 'set revoked_at = now(), email = null'),
    ('public.export_pilot_list()', 'from public.discovery_waitlist w;', 'from public.discovery_waitlist w where w.confirmed_at is not null;'),
    ('public.join_discovery_waitlist(text, text, boolean, text)', 'on conflict (email, side) do nothing;', 'on conflict (email, side) do nothing;
  perform public.email_list_link(e);'),
    ('public.export_my_data()', '    ''test_login'', exists', '    ''email_choices'', (select to_jsonb(c) - ''user_id'' from public.email_choices c where c.user_id = me),
    ''emails'', (select coalesce(jsonb_agg(jsonb_build_object(''kind'', e.kind, ''status'', e.status, ''created_at'', e.created_at, ''sent_at'', e.sent_at) order by e.created_at), ''[]'') from public.email_outbox e where e.member_id = me),
    ''test_login'', exists'),
    ('public.export_my_data()', '(select jsonb_build_object(''label'', b.label, ''used_at'', b.used_at) from public.beta_invites b where b.used_by = me limit 1)',
      '(select coalesce(jsonb_agg(jsonb_build_object(''label'', b.label, ''role'', b.side, ''created_at'', b.created_at, ''used_at'', b.used_at) order by b.created_at), ''[]'')
                  from public.beta_invites b where b.used_by = me or b.email = (select lower(u.email) from auth.users u where u.id = me))'),
    ('public.export_my_data()', 'jsonb_build_object(''about'', c.topic,', 'jsonb_build_object(''reference'', c.reference, ''about'', c.topic,'),
    ('public.close_account(uuid)', '  update public.beta_invites set used_by = null,', '  update public.beta_invites set revoked_at = coalesce(revoked_at, now()), email = null, label = ''Closed account'' where email = (select lower(u.email) from auth.users u where u.id = p_user);
  update public.beta_invites set used_by = null,'),
    ('public.close_account(uuid)', '  delete from public.member_roles where user_id = p_user;', '  delete from public.email_outbox where member_id = p_user;
  delete from public.email_choices where user_id = p_user;
  delete from public.member_roles where user_id = p_user;'),
    ('public.retention_due(text, interval)', '    when ''invitations'' then', '    when ''emails'' then
      return query select e.id::text from public.email_outbox e where e.status in (''sent'', ''failed'') and e.created_at < cutoff;
    when ''invitations'' then'),
    ('public.run_retention()', '      when ''invitations'' then', '      when ''emails'' then delete from public.email_outbox e where e.id = any (ids::uuid[]);
      when ''invitations'' then')
  ) v(f, was, now_is) loop
    def := pg_get_functiondef(x.f::regprocedure);
    if array_length(string_to_array(def, x.was), 1) <> 2 then raise exception '%: expected one place to change (%)', x.f, x.was; end if;
    execute replace(def, x.was, x.now_is);
  end loop;
end;
$$;

-- -----------------------------------------------------------------------------
-- Who may call what
-- -----------------------------------------------------------------------------
do $$
declare f text;
begin
  foreach f in array array['queue_email(text, uuid, text, jsonb)', 'email_open()', 'email_new_alert()', 'may_email_stranger(text)', 'plain_email(text)', 'drop_invitation_email()', 'email_list_link(text)', 'make_link_code()', 'make_reference(text)', 'alert_group(text)',
    'take_emails(integer)', 'finish_email(uuid, boolean, text, boolean)', 'queue_summaries()', 'drop_unconfirmed()',
    'emails_on()', 'email_health()', 'save_email_choices(text, boolean, boolean, boolean, boolean)', 'staff_names()', 'update_invitation_request(uuid, uuid, text)',
    'create_beta_invite(text, text, text)', 'reissue_beta_invite(uuid)', 'accept_invitation(text)', 'assign_contact_message(uuid, uuid)', 'pilot_list_totals()',
    'request_invitation(text, text, text, text)', 'my_early_access(text)', 'confirm_early_access(text)', 'withdraw_early_access(text)', 'confirm_list(text)', 'leave_list(text)',
    'invitation_state(text, text)', 'send_contact_message(text, text, text)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated, service_role';
  end loop;
  foreach f in array array['take_emails(integer)', 'finish_email(uuid, boolean, text, boolean)', 'queue_summaries()', 'drop_unconfirmed()'] loop
    execute 'grant execute on function public.' || f || ' to service_role';
  end loop;
  foreach f in array array['emails_on()', 'email_health()', 'save_email_choices(text, boolean, boolean, boolean, boolean)', 'staff_names()', 'update_invitation_request(uuid, uuid, text)',
    'create_beta_invite(text, text, text)', 'reissue_beta_invite(uuid)', 'accept_invitation(text)', 'assign_contact_message(uuid, uuid)', 'pilot_list_totals()'] loop
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
  execute 'grant execute on function public.request_invitation(text, text, text, text) to anon';
  foreach f in array array['my_early_access(text)', 'confirm_early_access(text)', 'withdraw_early_access(text)', 'confirm_list(text)', 'leave_list(text)', 'invitation_state(text, text)', 'send_contact_message(text, text, text)'] loop
    execute 'grant execute on function public.' || f || ' to anon, authenticated';
  end loop;
end;
$$;
