-- =============================================================================
-- A member's own data: a copy of it, closing an account, and deleting old data.
--
--   1. export_my_data(): everything we hold that the member may see, in one go.
--      It shows nothing about another member that the pages do not already show.
--   2. close_account(): server code only, after the member typed their password
--      again. Removes what is theirs alone. An accepted loan record is also the
--      other person's record, so it stays, delays and disputes included, and
--      shows "Former member" in place of the name.
--   3. retention_periods + run_retention(): deletes old data. EVERY period is
--      switched OFF. The periods are drafts until the founder and a solicitor
--      confirm them; changing or switching one on is one update by server code.
--
-- History stays append-only. The only way a row in a history table can be
-- deleted is from inside erase_loan_record(), erase_listing() or
-- run_retention(), for the one record or cut-off date they are working on.
-- =============================================================================

create table public.closed_accounts (
  user_id          uuid primary key references public.profiles (id) on delete cascade,
  closed_at        timestamptz not null default now(),
  login_removed_at timestamptz
);
comment on table public.closed_accounts is
  'Closed accounts. The row, and the empty profile it points at, go too once no loan record needs them.';

-- Stored files can be deleted only through the storage service, so the paths
-- wait here for server code.
create table public.files_to_delete (
  storage_path text primary key,
  added_at     timestamptz not null default now()
);
comment on table public.files_to_delete is
  'Stored files waiting to be deleted by server code. Kept a day, because an upload link given just before closing works for two hours.';

-- Company numbers unlinked from an operator with accepted loan records. Without
-- this, an operator could unlink the company or close an account with delays or
-- disputes on it, sign up again and link the same company to a clean record.
create table public.company_history (
  company_number text not null,
  owner_id       uuid not null references public.profiles (id) on delete cascade,
  unlinked_at    timestamptz not null default now(),
  primary key (company_number, owner_id)
);
comment on table public.company_history is
  'Company numbers unlinked from an operator who has accepted loan records. Nobody else can link the company until server code removes the row after a staff check.';

create table public.retention_periods (
  kind       text primary key check (kind in ('loan_records', 'loan_records_negative', 'introductions', 'checks', 'reports', 'audit_log', 'notifications', 'invitations', 'pilot_list')),
  keep_for   interval,
  enabled    boolean not null default false,
  updated_at timestamptz not null default now(),
  constraint retention_needs_a_period check (not enabled or keep_for is not null),
  -- Catches a typing slip such as '6', which PostgreSQL reads as six seconds.
  constraint retention_not_too_short check (keep_for >= interval '30 days')
);
comment on table public.retention_periods is
  'How long each kind of data is kept. DRAFT periods, all switched off until confirmed. Changed only by server code (service_role).';
insert into public.retention_periods (kind, keep_for) values
  ('loan_records', '6 years'),
  -- Not decided: whether delays, disputes and unpaid loans may ever be deleted.
  ('loan_records_negative', null),
  ('introductions', '6 years'),
  ('checks', '12 months'),
  ('reports', '2 years'),
  ('audit_log', '2 years'),
  ('notifications', '12 months'),
  ('invitations', '12 months'),
  ('pilot_list', '12 months');
create trigger retention_periods_set_updated_at before update on public.retention_periods
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- A closed account can do nothing, even with a sign-in that has not run out yet
-- -----------------------------------------------------------------------------
create or replace function public.is_closed(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.closed_accounts c where c.user_id = p_user);
$$;

create or replace function public.has_aal2()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((auth.jwt() ->> 'aal') = 'aal2', false) and not public.is_closed(auth.uid());
$$;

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
    and not public.is_closed(auth.uid())
  );
$$;

-- Nothing to tell a member who has left.
create or replace function public.notify_member(p_user uuid, p_kind text, p_target uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (user_id, kind, target_id)
  select p_user, p_kind, p_target where p_user is not null and not public.is_closed(p_user);
$$;

-- "Former member" is not a surname, so two closed accounts are not a match.
create or replace function public.surname_of(p_name text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  words text[] := regexp_split_to_array(btrim(regexp_replace(regexp_replace(lower(coalesce(p_name, '')), '[(][^)]*[)]', ' ', 'g'), '[^[:alpha:][:space:]-]', ' ', 'g')), '[[:space:]]+');
begin
  if p_name = 'Former member' then return null; end if;
  if coalesce(array_length(words, 1), 0) < 2 or char_length(words[array_length(words, 1)]) < 2 then
    return null;
  end if;
  return words[array_length(words, 1)];
end;
$$;

-- -----------------------------------------------------------------------------
-- The append-only guards, each with its one narrow exception
-- -----------------------------------------------------------------------------
create or replace function public.append_only_block_changes()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  r jsonb;
  deal text := nullif(current_setting('cosignal.erasing_deal', true), '');
begin
  if tg_op = 'DELETE' then
    r := to_jsonb(old);
    if r ->> 'deal_id' = deal then return old; end if;
    if tg_table_name = 'deal_integrity_reviews'
       and exists (select 1 from public.deal_integrity_flags f where f.id = (r ->> 'flag_id')::bigint and f.deal_id::text = deal) then
      return old;
    end if;
    if tg_table_name = 'listing_events' and r ->> 'listing_id' = nullif(current_setting('cosignal.erasing_listing', true), '') then
      return old;
    end if;
  end if;
  raise exception '% is append-only (% blocked)', tg_table_name, tg_op using errcode = '42501';
end;
$$;

create or replace function public.audit_log_block_changes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Never anything newer than 30 days, whatever the setting says.
  if tg_op = 'DELETE' and old.created_at < least(
       nullif(current_setting('cosignal.pruning_audit_before', true), '')::timestamptz, now() - interval '30 days')
     and nullif(current_setting('cosignal.pruning_audit_before', true), '') is not null then
    return old;
  end if;
  raise exception 'audit_log is append-only (% blocked)', tg_op using errcode = '42501';
end;
$$;

create or replace function public.deals_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if old.status = 'active' and old.id::text is distinct from nullif(current_setting('cosignal.erasing_deal', true), '') then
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

-- Links are kept while the account is open. Their labels name people, so they
-- go when it closes.
create or replace function public.track_record_shares_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if public.is_closed(old.operator_id) then return old; end if;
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

-- -----------------------------------------------------------------------------
-- Erasing one record. Internal: called by close_account() and run_retention()
-- -----------------------------------------------------------------------------
create or replace function public.erase_loan_record(p_deal_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1 from public.deals d where d.id = p_deal_id for update;
  perform set_config('cosignal.erasing_deal', p_deal_id::text, true);
  delete from public.deal_integrity_reviews r using public.deal_integrity_flags f where f.id = r.flag_id and f.deal_id = p_deal_id;
  delete from public.deal_integrity_flags where deal_id = p_deal_id;
  delete from public.milestone_events where deal_id = p_deal_id;
  delete from public.deal_messages where deal_id = p_deal_id;
  delete from public.deal_terms where deal_id = p_deal_id;
  delete from public.deal_milestones where deal_id = p_deal_id;
  delete from public.deals where id = p_deal_id; -- updates and reviews go with it
  perform set_config('cosignal.erasing_deal', '', true);
end;
$$;

create or replace function public.erase_listing(p_listing_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform set_config('cosignal.erasing_listing', p_listing_id::text, true);
  delete from public.listing_events where listing_id = p_listing_id;
  delete from public.listings where id = p_listing_id;
  perform set_config('cosignal.erasing_listing', '', true);
end;
$$;

-- What is left of a closed operator's listing goes with its last introduction.
create or replace function public.erase_leftover_introductions()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.introductions where investor_id is null and operator_id is null;
  perform public.erase_listing(l.id) from public.listings l
   where l.operator_id is null and not exists (select 1 from public.introductions i where i.listing_id = l.id);
end;
$$;

-- -----------------------------------------------------------------------------
-- Company numbers of operators with accepted loan records
-- -----------------------------------------------------------------------------
create or replace function public.companies_after_unlink()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.deals d where d.operator_id = old.owner_id and d.status = 'active') then
    insert into public.company_history (company_number, owner_id) values (old.company_number, old.owner_id)
    on conflict (company_number, owner_id) do update set unlinked_at = now();
  end if;
  return null;
end;
$$;
create trigger companies_after_unlink after delete on public.companies
  for each row execute function public.companies_after_unlink();

create or replace function public.companies_before_link()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.company_history h where h.company_number = new.company_number and h.owner_id <> new.owner_id) then
    raise exception 'this company was linked to another account with loan records' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger companies_before_link before insert or update of company_number, owner_id on public.companies
  for each row execute function public.companies_before_link();

-- -----------------------------------------------------------------------------
-- Closing an account
-- -----------------------------------------------------------------------------
-- For the page, and the "yes" server code needs from the database before it
-- closes anything.
create or replace function public.closing_summary()
returns table (loan_records integer, open_loans integer, unaccepted_records integer, introductions integer, listings integer, files integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null or not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  if public.is_staff() then raise exception 'a staff login is closed by an administrator' using errcode = '42501'; end if;
  return query select
    (select count(*) from public.deals d where me in (d.operator_id, d.investor_id) and d.status = 'active')::integer,
    (select count(*) from public.deals d where me in (d.operator_id, d.investor_id) and d.status = 'active' and not public.deal_repaid(d.id))::integer,
    (select count(*) from public.deals d where d.created_by = me and d.status <> 'active')::integer,
    (select count(*) from public.introductions i where me in (i.operator_id, i.investor_id))::integer,
    (select count(*) from public.listings l where l.operator_id = me)::integer,
    (select count(*) from public.listing_files f join public.listings l on l.id = f.listing_id where l.operator_id = me and f.removed_at is null)::integer;
end;
$$;

create or replace function public.close_account(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  d record;
  i record;
  l record;
begin
  perform 1 from public.profiles p where p.id = p_user for update;
  if not found then raise exception 'account not found' using errcode = 'P0002'; end if;
  if exists (select 1 from public.staff_roles s where s.user_id = p_user) then
    raise exception 'a staff login is closed by an administrator' using errcode = '42501';
  end if;
  if public.is_closed(p_user) then return; end if;
  insert into public.closed_accounts (user_id) values (p_user);

  -- Loan records nobody joined are the member's alone. The lock settles a race
  -- with someone joining at this moment: whoever was first wins.
  for d in select x.id, x.status, x.operator_id, x.investor_id from public.deals x
            where p_user in (x.created_by, x.operator_id, x.investor_id) for update loop
    if d.status = 'active' then
      perform public.notify_member(case when d.operator_id = p_user then d.investor_id else d.operator_id end, 'account_closed', d.id);
    else
      perform public.erase_loan_record(d.id);
    end if;
  end loop;
  delete from public.track_record_shares where operator_id = p_user;

  -- Introductions: ended, and the other side keeps the conversation.
  for i in select x.* from public.introductions x where p_user in (x.operator_id, x.investor_id) for update loop
    if i.status in ('requested', 'accepted') then
      perform public.notify_member(case when i.operator_id = p_user then i.investor_id else i.operator_id end, 'introduction_ended', i.id);
    end if;
    if i.investor_id = p_user then delete from public.introduction_checklist c where c.introduction_id = i.id; end if;
    update public.introductions x
       set status = case when x.status in ('requested', 'accepted') then 'ended' else x.status end,
           closed_at = coalesce(x.closed_at, now()),
           operator_id = case when x.operator_id = p_user then null else x.operator_id end,
           investor_id = case when x.investor_id = p_user then null else x.investor_id end
     where x.id = i.id;
  end loop;

  -- Listings: every file goes. The rest goes too, unless someone else has an
  -- introduction about it: then only the title and figures stay, with no owner.
  for l in select x.id from public.listings x where x.operator_id = p_user for update loop
    insert into public.files_to_delete (storage_path)
    select f.storage_path from public.listing_files f where f.listing_id = l.id
    on conflict do nothing;
    delete from public.listing_files f where f.listing_id = l.id;
    update public.listings set status = 'closed', summary = '', operator_id = null where id = l.id;
  end loop;
  perform public.erase_leftover_introductions();

  delete from public.companies where owner_id = p_user; -- officers go with it
  delete from public.verification_checks where user_id = p_user;
  delete from public.investor_preferences where user_id = p_user;
  delete from public.notifications where user_id = p_user;
  delete from public.sandbox_members where user_id = p_user;
  delete from public.member_roles where user_id = p_user;
  update public.beta_invites set used_by = null, label = 'Closed account' where used_by = p_user;
  update public.content_reports set reporter_id = null where reporter_id = p_user;
  delete from public.discovery_waitlist w using auth.users u where u.id = p_user and w.email = lower(u.email);
  update public.profiles set full_name = 'Former member', country = null, location = null, bio = null, phone_verified = false where id = p_user;

  insert into public.audit_log (actor_id, action, target) values (p_user, 'account.closed', 'member:' || p_user);
end;
$$;

-- When did the other side of this loan close their account? Null if they did not.
create or replace function public.other_side_closed_at(p_deal_id uuid)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select c.closed_at from public.deals d
  join public.closed_accounts c on c.user_id = case public.deal_side(d.id) when 'operator' then d.investor_id when 'investor' then d.operator_id end
  where d.id = p_deal_id;
$$;

-- What the storage and sign-in services still have to delete. A login is
-- deleted completely when no loan record needs the profile. Otherwise it is
-- emptied first, and deleted when the last such record goes.
create or replace function public.clean_up_queue()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'files', (select coalesce(jsonb_agg(q.storage_path), '[]') from (select f.storage_path from public.files_to_delete f order by f.added_at limit 500) q),
    'logins', (select coalesce(jsonb_agg(jsonb_build_object('user_id', q.user_id, 'keep_profile', q.needed)), '[]') from (
        select c.user_id, c.login_removed_at, x.needed from public.closed_accounts c
        cross join lateral (select exists (select 1 from public.deals d where c.user_id in (d.created_by, d.operator_id, d.investor_id)) as needed) x
        where c.login_removed_at is null or not x.needed
        order by c.closed_at limit 50) q));
$$;

create or replace function public.files_deleted(p_paths text[])
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.files_to_delete where storage_path = any (p_paths) and added_at < now() - interval '1 day';
$$;

create or replace function public.login_removed(p_user uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.closed_accounts set login_removed_at = now() where user_id = p_user and login_removed_at is null;
$$;

-- -----------------------------------------------------------------------------
-- Deleting old data
-- -----------------------------------------------------------------------------
-- When a loan ended: the day the second side confirmed repayment, or, if they
-- never both did, the latest due date or entry, whichever is later. Null while
-- it is still running.
create or replace function public.loan_ended_on(p_deal_id uuid)
returns date
language sql
stable
security definer
set search_path = ''
as $$
  with due as (select max((t.start_on + make_interval(months => t.term_months))::date) as on_ from public.deal_terms t where t.deal_id = p_deal_id),
  keys as (
    select greatest(max(e.created_at) filter (where e.party = 'operator'), max(e.created_at) filter (where e.party = 'investor')) as at_
    from public.milestone_events e join public.deal_milestones m on m.id = e.milestone_id
    where m.deal_id = p_deal_id and m.pos = 9 and e.kind = 'confirm'),
  last_entry as (select max(e.created_at) as at_ from public.milestone_events e where e.deal_id = p_deal_id)
  select case
    when public.deal_repaid(p_deal_id) then (keys.at_ at time zone 'Europe/London')::date
    when due.on_ < current_date then greatest(due.on_, (last_entry.at_ at time zone 'Europe/London')::date)
  end
  from due, keys, last_entry;
$$;

-- Anything the "negative history is permanent" promise covers: a delay or
-- dispute at any time, a loan not confirmed as repaid, repayment confirmed
-- after the due date, or a flag staff upheld.
create or replace function public.loan_has_negative_history(p_deal_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not public.deal_repaid(p_deal_id)
    or public.loan_ended_on(p_deal_id) > (select min((t.start_on + make_interval(months => t.term_months))::date) from public.deal_terms t where t.deal_id = p_deal_id)
    or exists (select 1 from public.milestone_events e where e.deal_id = p_deal_id and e.kind in ('delay', 'dispute'))
    or exists (select 1 from public.deal_updates u where u.deal_id = p_deal_id and u.delay_months > 0)
    or public.integrity_status(p_deal_id) <> 'clear';
$$;

create or replace function public.retention_due(p_kind text, p_keep_for interval)
returns setof text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  cutoff timestamptz := now() - p_keep_for;
begin
  if p_keep_for is null then return; end if;
  case p_kind
    when 'loan_records' then
      return query select d.id::text from public.deals d where d.status = 'active'
        and public.loan_ended_on(d.id) < cutoff::date and not public.loan_has_negative_history(d.id);
    when 'loan_records_negative' then
      return query select d.id::text from public.deals d where d.status = 'active'
        and public.loan_ended_on(d.id) < cutoff::date and public.loan_has_negative_history(d.id);
    when 'introductions' then
      return query select i.id::text from public.introductions i where i.closed_at < cutoff;
    when 'checks' then
      return query select v.id::text from public.verification_checks v where v.expires_at < cutoff;
    when 'reports' then
      return query select r.id::text from public.content_reports r where r.decided_at < cutoff;
    when 'audit_log' then
      return query select a.id::text from public.audit_log a where a.created_at < cutoff;
    when 'notifications' then
      return query select n.id::text from public.notifications n where n.created_at < cutoff;
    when 'invitations' then
      return query select b.id::text from public.beta_invites b where least(b.used_at, b.revoked_at, b.expires_at) < cutoff;
    when 'pilot_list' then
      return query select w.id::text from public.discovery_waitlist w where w.consented_at < cutoff;
  end case;
end;
$$;

-- Deletes what is past its period, for the kinds that are switched on. At most
-- 500 of each kind a run. Returns how many of each were deleted.
create or replace function public.run_retention()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.retention_periods%rowtype;
  ids text[];
  done jsonb := '{}';
begin
  for p in select * from public.retention_periods where enabled and keep_for is not null order by kind loop
    select coalesce(array_agg(x.id), '{}') into ids from (select t.id from public.retention_due(p.kind, p.keep_for) as t(id) limit 500) x;
    continue when cardinality(ids) = 0;
    case p.kind
      when 'loan_records', 'loan_records_negative' then perform public.erase_loan_record(x::uuid) from unnest(ids) x;
      when 'introductions' then
        delete from public.introductions i where i.id = any (ids::uuid[]);
        perform public.erase_leftover_introductions();
      when 'checks' then delete from public.verification_checks v where v.id = any (ids::uuid[]);
      when 'reports' then delete from public.content_reports r where r.id = any (ids::uuid[]);
      when 'audit_log' then
        perform set_config('cosignal.pruning_audit_before', (now() - p.keep_for)::text, true);
        delete from public.audit_log a where a.id = any (ids::bigint[]);
        perform set_config('cosignal.pruning_audit_before', '', true);
      when 'notifications' then delete from public.notifications n where n.id = any (ids::bigint[]);
      when 'invitations' then delete from public.beta_invites b where b.id = any (ids::uuid[]);
      when 'pilot_list' then delete from public.discovery_waitlist w where w.id = any (ids::bigint[]);
    end case;
    perform public.write_audit('retention.deleted', p.kind, 'count=' || cardinality(ids));
    done := done || jsonb_build_object(p.kind, cardinality(ids));
  end loop;
  return done;
end;
$$;

-- For the staff page: the periods, and how many records each would delete now.
create or replace function public.retention_preview()
returns table (kind text, keep_for text, enabled boolean, due bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_staff_aal2() then raise exception 'staff with two-step sign-in only' using errcode = '42501'; end if;
  return query select p.kind, p.keep_for::text, p.enabled,
      case when p.keep_for is not null then (select count(*) from public.retention_due(p.kind, p.keep_for)) end
    from public.retention_periods p order by p.kind;
end;
$$;

-- -----------------------------------------------------------------------------
-- A copy of everything we hold about the signed-in member that they may see
-- -----------------------------------------------------------------------------
create or replace function public.export_my_data()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  out jsonb;
begin
  if me is null or not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  if (select count(*) from public.audit_log a where a.actor_id = me and a.action = 'data.exported' and a.created_at > now() - interval '1 hour') >= 20 then
    raise exception 'you have downloaded your data many times just now, try again later' using errcode = '54000';
  end if;

  select jsonb_build_object(
    'account', (select jsonb_build_object('email', u.email, 'name', p.full_name, 'country', p.country, 'town', p.location, 'bio', p.bio,
                       'phone_verified', p.phone_verified, 'joined_at', p.created_at, 'last_changed_at', p.updated_at)
                  from public.profiles p join auth.users u on u.id = p.id where p.id = me),
    'roles', (select coalesce(jsonb_agg(jsonb_build_object('role', r.role, 'since', r.created_at) order by r.role), '[]') from public.member_roles r where r.user_id = me),
    'companies', (select coalesce(jsonb_agg(to_jsonb(c) - array['id', 'owner_id'] || jsonb_build_object('officers',
                       (select coalesce(jsonb_agg(to_jsonb(o) - array['id', 'company_id'] order by o.name), '[]') from public.company_officers o where o.company_id = c.id))), '[]')
                  from public.companies c where c.owner_id = me),
    'checks', (select coalesce(jsonb_agg(to_jsonb(v) - array['id', 'user_id'] order by v.created_at), '[]') from public.verification_checks v where v.user_id = me),
    'loan_records', (select coalesce(jsonb_agg(jsonb_build_object(
        'title', d.title, 'your_side', s.side, 'status', d.status, 'started_at', d.created_at, 'accepted_at', d.accepted_at,
        'other_side', (select p.full_name from public.profiles p where p.id = case s.side when 'operator' then d.investor_id else d.operator_id end),
        'under_staff_review', public.integrity_status(d.id) = 'under_review',
        'terms_recorded', (select coalesce(jsonb_agg(jsonb_build_object('side', t.party, 'amount_pounds', t.amount_pounds, 'yearly_rate_percent', t.rate_pct,
              'term_months', t.term_months, 'start_date', t.start_on, 'recorded_at', t.created_at) order by t.id), '[]') from public.deal_terms t where t.deal_id = d.id),
        'milestones', (select coalesce(jsonb_agg(jsonb_build_object('step', m.pos, 'title', m.title, 'status', public.milestone_status(m.id)) order by m.pos), '[]') from public.deal_milestones m where m.deal_id = d.id),
        'history', (select coalesce(jsonb_agg(jsonb_build_object('step', m.pos, 'side', e.party, 'entry', e.kind, 'note', e.note, 'recorded_at', e.created_at) order by e.id), '[]')
              from public.milestone_events e join public.deal_milestones m on m.id = e.milestone_id where e.deal_id = d.id),
        'messages', (select coalesce(jsonb_agg(jsonb_build_object('from', case when x.sender_id = me then 'you' else 'the other side' end, 'message', x.body, 'sent_at', x.created_at) order by x.id), '[]')
              from public.deal_messages x where x.deal_id = d.id),
        'progress_updates', (select coalesce(jsonb_agg(jsonb_build_object('is_correction', u.corrects is not null, 'percent_done', u.percent_done, 'delay_months', u.delay_months,
              'text', u.body, 'posted_at', u.created_at, 'wording_removed_at', u.removed_at) order by u.created_at), '[]') from public.deal_updates u where u.deal_id = d.id),
        'reviews', (select coalesce(jsonb_agg(jsonb_build_object('written_by', r.written_by, 'rating', r.rating, 'text', r.body, 'written_at', r.created_at,
              'wording_removed_at', r.removed_at, 'reply', r.reply, 'replied_at', r.replied_at, 'reply_wording_removed_at', r.reply_removed_at) order by r.created_at), '[]') from public.deal_reviews r where r.deal_id = d.id)
        ) order by d.created_at), '[]')
      from public.deals d cross join lateral (select public.deal_side(d.id) as side) s
      where me in (d.operator_id, d.investor_id)),
    'track_record_links', (select coalesce(jsonb_agg(jsonb_build_object('label', t.label, 'created_at', t.created_at, 'turned_off_at', t.revoked_at) order by t.created_at), '[]')
                  from public.track_record_shares t where t.operator_id = me),
    'listings', (select coalesce(jsonb_agg(to_jsonb(l) - array['id', 'operator_id'] || jsonb_build_object(
        'history', (select coalesce(jsonb_agg(jsonb_build_object('event', e.kind, 'reason', e.reason, 'figures_as_sent', e.as_sent - 'id', 'at', e.created_at) order by e.id), '[]') from public.listing_events e where e.listing_id = l.id),
        'files', (select coalesce(jsonb_agg(jsonb_build_object('name', f.file_name, 'kind', f.kind, 'size_bytes', f.size_bytes, 'added_at', f.created_at, 'deleted_at', f.removed_at) order by f.created_at), '[]') from public.listing_files f where f.listing_id = l.id)
        ) order by l.created_at), '[]') from public.listings l where l.operator_id = me),
    'unlinked_companies', (select coalesce(jsonb_agg(jsonb_build_object('company_number', h.company_number, 'unlinked_at', h.unlinked_at) order by h.unlinked_at), '[]') from public.company_history h where h.owner_id = me),
    'investor_preferences', (select to_jsonb(i) - 'user_id' from public.investor_preferences i where i.user_id = me),
    -- The investor's name stays hidden from the operator until both accepted. While
    -- introductions are switched off for this pair (introduction_side is null, as on
    -- the pages), the copy has the member's own words and dates only.
    'introductions', (select coalesce(jsonb_agg(jsonb_build_object(
        'development', case when s.shown or s.side = 'operator' then l.title end, 'your_side', s.side, 'started_by', i.started_by, 'status', i.status, 'investor_reference', i.investor_ref,
        'other_side', case when not s.shown then null when s.side = 'investor' then coalesce((select p.full_name from public.profiles p where p.id = i.operator_id), 'Former member')
                           when i.accepted_at is not null then coalesce((select p.full_name from public.profiles p where p.id = i.investor_id), 'Former member') end,
        'asked_at', i.created_at, 'accepted_at', i.accepted_at, 'closed_at', i.closed_at,
        'messages', (select coalesce(jsonb_agg(jsonb_build_object('from', case when m.sender = s.side then 'you' else 'the other side' end, 'message', m.body, 'sent_at', m.created_at, 'removed_at', m.removed_at) order by m.id), '[]')
              from public.introduction_messages m where m.introduction_id = i.id and (s.shown or m.sender = s.side)),
        'your_checklist', case when s.side = 'investor' then (select coalesce(jsonb_agg(jsonb_build_object('item', c.item, 'done_at', c.done_at) order by c.item), '[]')
              from public.introduction_checklist c where c.introduction_id = i.id) end,
        'files_you_opened', case when s.side = 'investor' then (select coalesce(jsonb_agg(jsonb_build_object('name', case when s.shown and i.status = 'accepted' and f.removed_at is null then f.file_name end, 'opened_at', v.created_at) order by v.id), '[]')
              from public.listing_file_views v join public.listing_files f on f.id = v.file_id where v.introduction_id = i.id and v.viewer = 'investor') end
        ) order by i.created_at), '[]')
      from public.introductions i join public.listings l on l.id = i.listing_id
      cross join lateral (select case when i.investor_id = me then 'investor' else 'operator' end as side, public.introduction_side(i.id) is not null as shown) s
      where me in (i.operator_id, i.investor_id)),
    -- Not the words reported: staff may have removed them since.
    'reports_you_made', (select coalesce(jsonb_agg(jsonb_build_object('about', r.target_type, 'reason', r.reason, 'status', case when r.status = 'open' then 'open' else 'answered' end, 'made_at', r.created_at, 'answered_at', r.decided_at) order by r.created_at), '[]')
                  from public.content_reports r where r.reporter_id = me),
    'notifications', (select coalesce(jsonb_agg(jsonb_build_object('kind', n.kind, 'at', n.created_at, 'read_at', n.read_at) order by n.id), '[]') from public.notifications n where n.user_id = me),
    'invitation', (select jsonb_build_object('label', b.label, 'used_at', b.used_at) from public.beta_invites b where b.used_by = me limit 1),
    'test_login', exists (select 1 from public.sandbox_members t where t.user_id = me),
    'pilot_list', (select coalesce(jsonb_agg(jsonb_build_object('email', w.email, 'side', w.side, 'agreed_at', w.consented_at)), '[]')
                  from public.discovery_waitlist w join auth.users u on lower(u.email) = w.email where u.id = me),
    'activity_log', (select coalesce(jsonb_agg(jsonb_build_object('action', a.action, 'at', a.created_at) order by a.id), '[]') from public.audit_log a where a.actor_id = me)
  ) into out;
  perform public.write_audit('data.exported', 'member:' || me, null);
  return out;
end;
$$;

-- =============================================================================
-- Row level security and privileges. No policies: nobody reads these tables
-- through the API.
-- =============================================================================
alter table public.closed_accounts   enable row level security;
alter table public.files_to_delete   enable row level security;
alter table public.company_history   enable row level security;
alter table public.retention_periods enable row level security;
revoke all on table public.closed_accounts, public.files_to_delete, public.company_history, public.retention_periods
  from public, anon, authenticated, service_role;
grant select, update (keep_for, enabled) on public.retention_periods to service_role;
grant select, delete on public.company_history to service_role;

do $$
declare f text;
begin
  -- Internal.
  foreach f in array array['is_closed(uuid)', 'erase_loan_record(uuid)', 'erase_listing(uuid)', 'erase_leftover_introductions()',
    'companies_after_unlink()', 'companies_before_link()', 'loan_ended_on(uuid)', 'loan_has_negative_history(uuid)', 'retention_due(text, interval)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated, service_role';
  end loop;
  -- Server code only.
  foreach f in array array['close_account(uuid)', 'clean_up_queue()', 'files_deleted(text[])', 'login_removed(uuid)', 'run_retention()'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated';
    execute 'grant execute on function public.' || f || ' to service_role';
  end loop;
  -- Members and staff.
  foreach f in array array['closing_summary()', 'other_side_closed_at(uuid)', 'export_my_data()', 'retention_preview()'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, service_role';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end;
$$;
