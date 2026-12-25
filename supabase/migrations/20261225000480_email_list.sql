-- =============================================================================
-- Cosignal: the email list for people who are not members yet.
--
-- Replaces the pause of 21 December 2026 (20261221000110_pause_pilot_list.sql)
-- with a switch, so the list opens and closes without another migration.
--
--   * The 'pilot_list' switch starts off. The list also needs its deletion
--     period to be switched on, because the page says how long we keep an address.
--   * The same table and function as before: an email address, a side, when they
--     agreed and to which wording.
--   * Nobody can read the table through the API. Staff see totals, and take a
--     copy with export_pilot_list(), which is logged.
--   * Staff can take one address off when its owner asks.
-- =============================================================================

do $$
declare def text;
begin
  def := (select pg_get_constraintdef(oid) from pg_constraint where conname = 'platform_switches_key_check');
  if strpos(def, '''listings''::text') = 0 then raise exception 'platform_switches_key_check: place to add pilot_list not found'; end if;
  alter table public.platform_switches drop constraint platform_switches_key_check;
  execute 'alter table public.platform_switches add constraint platform_switches_key_check ' || replace(def, '''listings''::text', '''listings''::text, ''pilot_list''::text');
end;
$$;
insert into public.platform_switches (key) values ('pilot_list');

comment on table public.discovery_waitlist is
  'The email list (/early-access). Email and side only. Staff see totals and take a logged copy; never readable through the API.';

create or replace function public.pilot_list_open()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.platform_switches s where s.key = 'pilot_list' and s.enabled)
     and exists (select 1 from public.retention_periods p where p.kind = 'pilot_list' and p.enabled and p.keep_for is not null);
$$;

create or replace function public.join_discovery_waitlist(p_email text, p_side text, p_consent boolean, p_consent_version text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  e text := lower(btrim(coalesce(p_email, '')));
begin
  if not public.pilot_list_open() then
    raise exception 'the email list is not open yet' using errcode = '42501';
  end if;
  if p_consent is distinct from true then
    raise exception 'consent is required' using errcode = '22023';
  end if;
  if p_side is null or p_side not in ('operator', 'lender') then
    raise exception 'choose operator or lender' using errcode = '22023';
  end if;
  -- Starts with a letter or number, so an address can never run as a formula
  -- when staff open the list in a spreadsheet.
  if char_length(e) not between 3 and 254 or e !~ '^[a-z0-9][a-z0-9._%+''-]*@[a-z0-9-]+(\.[a-z0-9-]+)+$' then
    raise exception 'enter a valid email address' using errcode = '22023';
  end if;
  if p_consent_version is null or p_consent_version !~ '^[a-z0-9-]{1,40}$' then
    raise exception 'consent wording version is required' using errcode = '22023';
  end if;
  -- The function is callable with the public key, so cap how fast the list
  -- can grow. Far above any real sign-up rate; stops flooding.
  if (select count(*) from public.discovery_waitlist w where w.consented_at > now() - interval '1 hour') >= 200 then
    raise exception 'too many sign-ups just now, try again later' using errcode = '54000';
  end if;
  insert into public.discovery_waitlist (email, side, consent_version) values (e, p_side, p_consent_version)
  on conflict (email, side) do nothing;
end;
$$;

-- Totals only.
create or replace function public.pilot_list_totals()
returns table (side text, total bigint, last_week bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_staff_aal2() then raise exception 'staff with two-step sign-in only' using errcode = '42501'; end if;
  return query
    select s.side, count(w.id), count(w.id) filter (where w.consented_at > now() - interval '7 days')
    from (values ('lender'), ('operator')) as s(side)
    left join public.discovery_waitlist w on w.side = s.side
    group by s.side order by s.side;
end;
$$;

-- One value rather than rows, so the API's limit on rows cannot cut the list short.
create or replace function public.export_pilot_list()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  list jsonb;
begin
  if not public.is_staff_aal2() then raise exception 'staff with two-step sign-in only' using errcode = '42501'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('email', w.email, 'side', w.side, 'agreed_at', w.consented_at, 'wording', w.consent_version) order by w.consented_at, w.id), '[]')
    into list from public.discovery_waitlist w;
  perform public.write_audit('pilot_list.exported', 'pilot_list', jsonb_array_length(list) || ' addresses');
  return list;
end;
$$;

-- Both sides at once: whoever asks to come off wants no more email.
create or replace function public.remove_from_pilot_list(p_email text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_staff_aal2() then raise exception 'staff with two-step sign-in only' using errcode = '42501'; end if;
  delete from public.discovery_waitlist w where w.email = lower(btrim(coalesce(p_email, '')));
  if not found then return false; end if;
  -- The log says that it happened, never whose address it was.
  perform public.write_audit('pilot_list.removed', 'pilot_list', null);
  return true;
end;
$$;

revoke all on function public.pilot_list_open()            from public;
revoke all on function public.pilot_list_totals()          from public, anon;
revoke all on function public.export_pilot_list()          from public, anon;
revoke all on function public.remove_from_pilot_list(text) from public, anon;
grant execute on function public.pilot_list_open()            to anon, authenticated;
grant execute on function public.join_discovery_waitlist(text, text, boolean, text) to anon, authenticated;
grant execute on function public.pilot_list_totals()          to authenticated;
grant execute on function public.export_pilot_list()          to authenticated;
grant execute on function public.remove_from_pilot_list(text) to authenticated;
