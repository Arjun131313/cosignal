-- =============================================================================
-- Private beta, part 2: sign-up by invitation only.
--
--   * Staff make a one-time code in /admin/invites and send it themselves. The
--     code is shown once and stored only as a hash. It lasts 14 days.
--   * The check is inside the function that runs whenever a login is created,
--     so it cannot be skipped by calling the sign-in service directly.
--   * platform_switches has a new 'open_sign_up' row, OFF. Turning it on (server
--     code only) lets anyone sign up again.
--   * A new member gets the role the invitation was for.
--   * No email address is stored on an invitation, only a label for staff.
-- =============================================================================

alter table public.platform_switches drop constraint platform_switches_key_check;
alter table public.platform_switches add constraint platform_switches_key_check
  check (key in ('listings', 'introductions', 'open_sign_up'));
insert into public.platform_switches (key) values ('open_sign_up');

create table public.beta_invites (
  id         uuid primary key default gen_random_uuid(),
  code_hash  text not null unique,
  label      text not null check (char_length(btrim(label)) between 1 and 80),
  side       text not null check (side in ('investor', 'operator', 'builder')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  used_at    timestamptz,
  used_by    uuid references public.profiles (id) on delete set null,
  revoked_at timestamptz
);

comment on table public.beta_invites is
  'One-time invitations to the private beta. The code is stored only as a hash. Made and read by staff with two-step sign-in.';

alter table public.beta_invites enable row level security;
create policy beta_invites_select_staff on public.beta_invites
  for select to authenticated using ((select public.is_staff_aal2()));
revoke all on table public.beta_invites from public, anon, authenticated;
grant select (id, label, side, created_at, expires_at, used_at, used_by, revoked_at) on public.beta_invites to authenticated;

create or replace function public.create_beta_invite(p_label text, p_side text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  code text;
  new_id uuid;
begin
  if not public.is_staff_aal2() then
    raise exception 'staff with two-step sign-in only' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_label, ''))) not between 1 and 80 then
    raise exception 'give the invitation a label of up to 80 characters' using errcode = '22023';
  end if;
  if p_side is null or p_side not in ('investor', 'operator', 'builder') then
    raise exception 'choose a role' using errcode = '22023';
  end if;
  -- 64 random bits, as for loan invite codes.
  code := upper(substr(md5(gen_random_uuid()::text || gen_random_uuid()::text), 1, 16));
  code := substr(code, 1, 4) || '-' || substr(code, 5, 4) || '-' || substr(code, 9, 4) || '-' || substr(code, 13, 4);
  insert into public.beta_invites (code_hash, label, side)
  values (public.invite_code_hash(code), btrim(p_label), p_side) returning id into new_id;
  perform public.write_audit('invite.created', 'invite:' || new_id, 'side=' || p_side);
  return code;
end;
$$;

create or replace function public.revoke_beta_invite(p_invite_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_staff_aal2() then
    raise exception 'staff with two-step sign-in only' using errcode = '42501';
  end if;
  update public.beta_invites set revoked_at = now() where id = p_invite_id and used_at is null and revoked_at is null;
  if not found then raise exception 'this invitation has already been used or withdrawn' using errcode = 'P0002'; end if;
  perform public.write_audit('invite.withdrawn', 'invite:' || p_invite_id, null);
end;
$$;

-- For the sign-up page, so a mistyped code gets a clear answer. The check that
-- matters is in handle_new_user(). Codes are 64 random bits, so this cannot
-- be used to guess one.
create or replace function public.can_sign_up(p_code text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.platform_switches s where s.key = 'open_sign_up' and s.enabled)
      or exists (select 1 from public.beta_invites i
                 where i.code_hash = public.invite_code_hash(p_code)
                   and i.used_at is null and i.revoked_at is null and i.expires_at > now());
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  given_role text;
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''));

  -- One statement, so two sign-ups with the same code cannot both succeed.
  update public.beta_invites i set used_at = now(), used_by = new.id
   where i.code_hash = public.invite_code_hash(new.raw_user_meta_data ->> 'invite_code')
     and i.used_at is null and i.revoked_at is null and i.expires_at > now()
  returning i.side into given_role;

  if given_role is not null then
    insert into public.member_roles (user_id, role) values (new.id, given_role);
  elsif not exists (select 1 from public.platform_switches s where s.key = 'open_sign_up' and s.enabled) then
    raise exception 'sign-up is by invitation only' using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function public.handle_new_user()                  from public, anon, authenticated;
revoke all on function public.create_beta_invite(text, text)     from public, anon;
revoke all on function public.revoke_beta_invite(uuid)           from public, anon;
revoke all on function public.can_sign_up(text)                  from public, authenticated;
grant execute on function public.create_beta_invite(text, text)  to authenticated;
grant execute on function public.revoke_beta_invite(uuid)        to authenticated;
grant execute on function public.can_sign_up(text)               to anon;
