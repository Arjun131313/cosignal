-- =============================================================================
-- Cosignal: a visitor can ask for an invitation.
--
--   * The 'invitation_requests' switch starts off, and stays off until the
--     privacy notice is published and somebody answers the support address. It
--     also needs the deletion period for requests to be switched on.
--   * We keep an email address, a role and a short note. The page gives the same
--     answer whether or not we already know the address.
--   * Staff say yes (which makes a code they send by email themselves) or no
--     (which deletes the request there and then).
--   * Creating an account deletes the request for that address, so no member has
--     one and export_my_data() has nothing to add.
-- =============================================================================

do $$
declare def text;
begin
  def := (select pg_get_constraintdef(oid) from pg_constraint where conname = 'platform_switches_key_check');
  if strpos(def, '''listings''::text') = 0 then raise exception 'platform_switches_key_check: place to add invitation_requests not found'; end if;
  alter table public.platform_switches drop constraint platform_switches_key_check;
  execute 'alter table public.platform_switches add constraint platform_switches_key_check ' || replace(def, '''listings''::text', '''listings''::text, ''invitation_requests''::text');

  def := (select pg_get_constraintdef(oid) from pg_constraint where conname = 'retention_periods_kind_check');
  if strpos(def, '''invitations''::text') = 0 then raise exception 'retention_periods_kind_check: place to add invitation_requests not found'; end if;
  alter table public.retention_periods drop constraint retention_periods_kind_check;
  execute 'alter table public.retention_periods add constraint retention_periods_kind_check ' || replace(def, '''invitations''::text', '''invitations''::text, ''invitation_requests''::text');
end;
$$;
insert into public.platform_switches (key) values ('invitation_requests');
insert into public.retention_periods (kind, keep_for) values ('invitation_requests', '6 months'); -- a draft, switched off like the rest

create table public.invitation_requests (
  id         uuid primary key default gen_random_uuid(),
  email      text not null unique check (char_length(email) between 3 and 254 and email like '%_@_%' and email = lower(email)),
  side       text not null check (side in ('investor', 'operator')),
  about      text not null default '' check (char_length(about) <= 500),
  created_at timestamptz not null default now(),
  invited_at timestamptz
);
create index invitation_requests_waiting_idx on public.invitation_requests (created_at) where invited_at is null;
comment on table public.invitation_requests is
  'Visitors who asked for an invitation. Read by staff only. Deleted when staff say no or the person joins.';
alter table public.invitation_requests enable row level security;
create policy invitation_requests_select_staff on public.invitation_requests
  for select to authenticated using ((select public.is_staff_aal2()));
revoke all on table public.invitation_requests from public, anon, authenticated, service_role;
grant select on public.invitation_requests to authenticated;

-- When somebody asked, and nothing about who. The hourly limit counts these, so
-- that it says nothing about which addresses we already know.
create table public.invitation_request_attempts (at timestamptz not null default clock_timestamp());
alter table public.invitation_request_attempts enable row level security;
revoke all on table public.invitation_request_attempts from public, anon, authenticated, service_role;

-- Also needs the deletion period to be switched on, because the page says how long we keep a request.
create or replace function public.invitation_requests_open()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.platform_switches s where s.key = 'invitation_requests' and s.enabled)
     and exists (select 1 from public.retention_periods p where p.kind = 'invitation_requests' and p.enabled and p.keep_for is not null);
$$;

create or replace function public.request_invitation(p_email text, p_side text, p_about text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  e text := lower(btrim(coalesce(p_email, '')));
  words text := btrim(coalesce(p_about, ''));
begin
  if not public.invitation_requests_open() then raise exception 'requests are not open yet' using errcode = '42501'; end if;
  if char_length(e) not between 3 and 254 or e not like '%_@_%' then raise exception 'enter a valid email address' using errcode = '22023'; end if;
  if p_side is null or p_side not in ('investor', 'operator') then raise exception 'choose a role' using errcode = '22023'; end if;
  if char_length(words) > 500 then raise exception 'use 500 characters or fewer' using errcode = '22023'; end if;
  -- One at a time, so the limit holds.
  perform pg_advisory_xact_lock(hashtext('invitation_requests'));
  delete from public.invitation_request_attempts a where a.at < now() - interval '1 hour';
  if (select count(*) from public.invitation_request_attempts) >= 60 then
    raise exception 'too many requests just now, try again in an hour' using errcode = '54000';
  end if;
  insert into public.invitation_request_attempts default values;
  -- Said to nobody: whether the address already has an account.
  if exists (select 1 from auth.users u where lower(u.email) = e) then return; end if;
  -- A second request changes nothing, unless the code we sent has run out.
  insert into public.invitation_requests as r (email, side, about) values (e, p_side, words)
  on conflict (email) do update set side = excluded.side, about = excluded.about, created_at = now(), invited_at = null
    where r.invited_at < now() - interval '14 days';
end;
$$;

-- Yes makes a code, shown once. No deletes the request.
create or replace function public.answer_invitation_request(p_request_id uuid, p_invite boolean)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  asked public.invitation_requests%rowtype;
begin
  if not public.is_staff_aal2() then raise exception 'staff with two-step sign-in only' using errcode = '42501'; end if;
  if p_invite is null then raise exception 'choose yes or no' using errcode = '22023'; end if;
  select * into asked from public.invitation_requests r where r.id = p_request_id for update;
  if not found or (p_invite and asked.invited_at is not null) then raise exception 'this request has already been answered' using errcode = 'P0002'; end if;
  if p_invite then
    update public.invitation_requests set invited_at = now() where id = asked.id;
    perform public.write_audit('invite.request_accepted', 'invitation_request:' || asked.id, null);
    -- The label carries no email address, only enough to match it to the request.
    return public.create_beta_invite('Request ' || upper(left(asked.id::text, 8)), asked.side);
  end if;
  delete from public.invitation_requests where id = asked.id;
  perform public.write_audit('invite.request_deleted', 'invitation_request:' || asked.id, null);
  return null;
end;
$$;

-- Edits in place, so nothing else in these functions can change by accident.
do $$
declare
  edit record;
  def text;
begin
  for edit in select * from (values
    ('public.handle_new_user()',
     '  return new;',
     '  delete from public.invitation_requests q where q.email = lower(new.email);
  return new;'),
    ('public.retention_due(text, interval)',
     '    when ''invitations'' then',
     '    when ''invitation_requests'' then
      return query select q.id::text from public.invitation_requests q where coalesce(q.invited_at, q.created_at) < cutoff;
    when ''invitations'' then'),
    ('public.run_retention()',
     '      when ''invitations'' then',
     '      when ''invitation_requests'' then delete from public.invitation_requests q where q.id = any (ids::uuid[]);
      when ''invitations'' then')
  ) as t(fn, was, becomes) loop
    def := pg_get_functiondef(edit.fn::regprocedure);
    if array_length(string_to_array(def, edit.was), 1) <> 2 then raise exception '%: expected one place to add invitation requests', edit.fn; end if;
    execute replace(def, edit.was, edit.becomes);
  end loop;
end;
$$;

revoke all on function public.invitation_requests_open()                    from public, authenticated;
revoke all on function public.request_invitation(text, text, text)          from public, authenticated;
revoke all on function public.answer_invitation_request(uuid, boolean)      from public, anon;
grant execute on function public.invitation_requests_open()                 to anon;
grant execute on function public.request_invitation(text, text, text)       to anon;
grant execute on function public.answer_invitation_request(uuid, boolean)   to authenticated;
