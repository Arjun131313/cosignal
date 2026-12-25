-- What an operator shows of themselves: a portrait, a logo, a cover photo, photos on a listing and a
-- short address for their profile.
--   1. operator_pictures: files stay in the private store "project-photos". Nobody opens one except
--      through open_showcase_picture(), which asks the same questions as the profile or listing does.
--   2. Photos on a listing change only while the listing is being edited, so staff see them before anyone else.
--   3. operator_addresses: /operators/your-name. It is a way in for people who may already see the
--      profile, never a public page: for anyone else it answers the same as an address nobody has.
--   4. report_operator(): staff can take the pictures and the introduction off a profile.

create table public.operator_pictures (
  id           uuid primary key default gen_random_uuid(),
  operator_id  uuid not null references public.profiles (id) on delete cascade,
  kind         text not null check (kind in ('portrait', 'logo', 'cover', 'listing')),
  listing_id   uuid references public.listings (id) on delete cascade,
  caption      text not null check (char_length(caption) between 3 and 120),
  storage_path text not null unique,
  size_bytes   integer not null check (size_bytes between 1 and 5242880),
  created_at   timestamptz not null default now(),
  ready_at     timestamptz,
  check ((kind = 'listing') = (listing_id is not null))
);
create index operator_pictures_operator_idx on public.operator_pictures (operator_id);
create index operator_pictures_listing_idx on public.operator_pictures (listing_id);
create unique index operator_pictures_one_each on public.operator_pictures (operator_id, kind) where kind <> 'listing';
comment on table public.operator_pictures is
  'Pictures an operator adds to their profile and listings, as JPEGs with no hidden details. Shown once server code has checked the file. Nobody checks that a portrait is of the operator.';

-- However a picture goes (deleted, its listing deleted, its owner gone), its file is queued for deletion.
create function public.operator_picture_gone()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.files_to_delete (storage_path, store) values (old.storage_path, 'project-photos') on conflict do nothing;
  return old;
end;
$$;
create trigger operator_picture_gone before delete on public.operator_pictures for each row execute function public.operator_picture_gone();

create function public.add_operator_picture(p_kind text, p_listing_id uuid, p_caption text, p_size integer)
returns table (picture_id uuid, storage_path text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  new_id uuid := gen_random_uuid();
  words text := btrim(coalesce(p_caption, ''));
  path text;
begin
  if not public.has_aal2() or not public.has_role('operator') then raise exception 'operators need two-step sign-in for this' using errcode = '42501'; end if;
  if p_kind is null or p_kind not in ('portrait', 'logo', 'cover', 'listing') or (p_kind = 'listing') <> (p_listing_id is not null) then
    raise exception 'choose what the picture is for' using errcode = '22023';
  end if;
  if char_length(words) not between 3 and 120 then raise exception 'say what the photo shows, in 3 to 120 characters' using errcode = '22023'; end if;
  if public.wording_problem(words) is not null then raise exception '%', public.wording_problem(words) using errcode = '22023'; end if;
  if p_size is null or p_size not between 1 and 5242880 then raise exception 'photos can be up to 5 MB' using errcode = '22023'; end if;
  perform 1 from public.profiles x where x.id = me for update; -- one at a time, so the limits hold
  if public.is_closed(me) then raise exception 'sign in required' using errcode = '42501'; end if;
  if p_kind = 'listing' then
    perform 1 from public.listings l where l.id = p_listing_id and l.operator_id = me for update;
    if not found then raise exception 'not your listing' using errcode = '42501'; end if;
    if not exists (select 1 from public.listings l where l.id = p_listing_id and l.status in ('draft', 'changes_requested')) then
      raise exception 'photos can be changed only while you are editing the listing' using errcode = '22023';
    end if;
    delete from public.operator_pictures x where x.listing_id = p_listing_id and x.ready_at is null and x.created_at < now() - interval '1 hour';
    if (select count(*) from public.operator_pictures x where x.listing_id = p_listing_id) >= 6 then
      raise exception 'a listing can hold 6 photos. Delete one first' using errcode = '22023';
    end if;
  else
    delete from public.operator_pictures x where x.operator_id = me and x.kind = p_kind and x.ready_at is null;
    if exists (select 1 from public.operator_pictures x where x.operator_id = me and x.kind = p_kind) then
      raise exception 'delete the picture you have first' using errcode = '22023';
    end if;
  end if;
  path := 'showcase/' || me || '/' || new_id || '.jpg';
  insert into public.operator_pictures (id, operator_id, kind, listing_id, caption, storage_path, size_bytes)
  values (new_id, me, p_kind, p_listing_id, words, path, p_size);
  perform public.write_audit('operator_picture.added', p_kind || ':' || new_id, null);
  return query select new_id, path;
end;
$$;

create function public.remove_operator_picture(p_picture_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  x public.operator_pictures%rowtype;
begin
  if not public.has_aal2() then raise exception 'operators need two-step sign-in for this' using errcode = '42501'; end if;
  select * into x from public.operator_pictures where id = p_picture_id and operator_id = auth.uid() for update;
  if not found then raise exception 'not your photo' using errcode = '42501'; end if;
  -- One that never finished uploading was never shown, so it can go at any time.
  if x.listing_id is not null and x.ready_at is not null
     and not exists (select 1 from public.listings l where l.id = x.listing_id and l.status in ('draft', 'changes_requested')) then
    raise exception 'photos can be changed only while you are editing the listing' using errcode = '22023';
  end if;
  delete from public.operator_pictures where id = x.id;
  perform public.write_audit('operator_picture.removed', x.kind || ':' || x.id, null);
  return x.storage_path;
end;
$$;

-- Server only, once it has read the file. A listing sent for checks in the meantime keeps only what staff can see.
create function public.operator_picture_checked(p_picture_id uuid, p_size integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.operator_pictures x set ready_at = now(), size_bytes = p_size
   where x.id = p_picture_id and x.ready_at is null
     and (x.listing_id is null or exists (select 1 from public.listings l where l.id = x.listing_id and l.status in ('draft', 'changes_requested') for update));
  return found;
end;
$$;

-- The one rule for who may see a picture, used for the lists and for opening the file.
create function public.can_see_operator_picture(p public.operator_pictures)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.strong_session() and p.ready_at is not null
     and case when p.operator_id = auth.uid() then true
              when p.kind <> 'listing' then public.can_see_operator(p.operator_id)
              else exists (select 1 from public.listings l where l.id = p.listing_id
                            and ((public.is_staff_aal2() and l.status <> 'draft')
                              or (l.status = 'published' and public.can_discover(p.operator_id)))) end;
$$;

create function public.operator_pictures_for(p_operator_ids uuid[], p_listing_ids uuid[])
returns table (id uuid, operator_id uuid, kind text, listing_id uuid, caption text)
language sql
stable
security definer
set search_path = ''
as $$
  select x.id, x.operator_id, x.kind, x.listing_id, x.caption
    from public.operator_pictures x
   where public.strong_session() and ((x.kind <> 'listing' and x.operator_id = any (p_operator_ids[1:100])) or x.listing_id = any (p_listing_ids[1:100]))
     and public.can_see_operator_picture(x)
   order by x.created_at, x.id;
$$;

create function public.open_showcase_picture(p_picture_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  x public.operator_pictures%rowtype;
begin
  select * into x from public.operator_pictures where id = p_picture_id;
  if not found or not public.can_see_operator_picture(x) then return null; end if;
  if x.operator_id <> auth.uid() and public.is_staff_aal2() then perform public.write_audit('operator_picture.opened_by_staff', 'photo:' || x.id, null); end if;
  return x.storage_path;
end;
$$;

-- An address keeps working after the operator picks another, so an old link never leads to somebody else.
create table public.operator_addresses (
  address     text primary key check (address ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(address) between 3 and 40
                                      and address !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'),
  operator_id uuid not null references public.profiles (id) on delete cascade,
  current     boolean not null default true,
  created_at  timestamptz not null default now()
);
create unique index operator_addresses_one_current on public.operator_addresses (operator_id) where current;
create index operator_addresses_operator_idx on public.operator_addresses (operator_id);
comment on table public.operator_addresses is 'Short addresses for operator profiles. Not public: operator_at() answers only somebody who may see that operator.';

create function public.set_operator_address(p_address text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  wanted text := lower(btrim(coalesce(p_address, '')));
begin
  if not public.has_aal2() or not public.has_role('operator') then raise exception 'operators need two-step sign-in for this' using errcode = '42501'; end if;
  -- So that nobody unchecked can try names to see which are taken, or take somebody else's.
  if not public.member_approved(me, 'operator') then raise exception 'you can choose an address once you are approved' using errcode = '22023'; end if;
  if wanted !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or char_length(wanted) not between 3 and 40
     or wanted ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    raise exception 'use 3 to 40 small letters, numbers and single dashes' using errcode = '22023';
  end if;
  if public.wording_problem(replace(wanted, '-', ' ')) is not null then raise exception '%', public.wording_problem(replace(wanted, '-', ' ')) using errcode = '22023'; end if;
  perform 1 from public.profiles x where x.id = me for update;
  if public.is_closed(me) then raise exception 'sign in required' using errcode = '42501'; end if;
  if exists (select 1 from public.operator_addresses a where a.address = wanted and a.operator_id <> me) then raise exception 'that address is taken' using errcode = '22023'; end if;
  if not exists (select 1 from public.operator_addresses a where a.address = wanted)
     and (select count(*) from public.operator_addresses a where a.operator_id = me) >= 5 then
    raise exception 'you have used five addresses, which is the most. Pick one you had before' using errcode = '22023';
  end if;
  update public.operator_addresses set current = false where operator_id = me and current;
  insert into public.operator_addresses (address, operator_id) values (wanted, me)
  on conflict (address) do update set current = true where operator_addresses.operator_id = me;
  if not found then raise exception 'that address is taken' using errcode = '22023'; end if;
  perform public.write_audit('operator_address.chosen', 'member:' || me, null);
end;
$$;

-- Not for staff: they reach a member through the staff console, where opening one is logged.
create function public.operator_at(p_address text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select a.operator_id from public.operator_addresses a where public.strong_session() and not public.is_staff_aal2() and a.address = lower(p_address) and public.can_see_operator(a.operator_id);
$$;

-- Reports about a profile's pictures or introduction.
alter table public.content_reports drop constraint content_reports_target_type_check;
alter table public.content_reports add constraint content_reports_target_type_check
  check (target_type in ('listing', 'introduction', 'message', 'review', 'update', 'past_project', 'loan_message', 'extension', 'operator'));

create function public.report_operator(p_operator_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  reason text := btrim(coalesce(p_reason, ''));
begin
  if not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  if char_length(reason) not between 5 and 1000 then raise exception 'say what is wrong in 5 to 1,000 characters' using errcode = '22023'; end if;
  if p_operator_id is null or p_operator_id = auth.uid() or not public.can_see_operator(p_operator_id)
     or not exists (select 1 from public.member_roles r where r.user_id = p_operator_id and r.role = 'operator') then raise exception 'not found' using errcode = 'P0002'; end if;
  insert into public.content_reports (reporter_id, target_type, target_id, reason, quoted)
  select auth.uid(), 'operator', p.id::text, reason, left(p.bio, 2000) from public.profiles p where p.id = p_operator_id
  on conflict do nothing;
  perform public.write_audit('report.made', 'operator:' || p_operator_id, null);
end;
$$;

-- Never the record: loans, past projects, reviews and company facts are untouched.
create function public.operator_reported()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.operator_pictures where operator_id = new.target_id::uuid and kind <> 'listing';
  update public.profiles set bio = null where id = new.target_id::uuid;
  if found then perform public.notify_member(new.target_id::uuid, 'profile_wording_removed', null); end if;
  return null;
end;
$$;
create trigger content_reports_operator after update of status on public.content_reports for each row
  when (new.target_type = 'operator' and new.status = 'removed' and old.status = 'open') execute function public.operator_reported();

create function public.showcase_on_close()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.operator_pictures where operator_id = new.user_id;
  delete from public.operator_addresses where operator_id = new.user_id;
  return new;
end;
$$;
create trigger closed_accounts_showcase after insert on public.closed_accounts for each row execute function public.showcase_on_close();

do $$
declare
  src text := pg_get_functiondef('public.export_my_data()'::regprocedure);
  find constant text := '  ) || jsonb_build_object(
    ''sign_ins'',';
begin
  if (length(src) - length(replace(src, find, ''))) / length(find) <> 1 then raise exception 'export_my_data() has changed'; end if;
  execute replace(src, find, '  ) || jsonb_build_object(
    ''profile_pictures'', (select coalesce(jsonb_agg(jsonb_build_object(''what_for'', x.kind, ''caption'', x.caption, ''size_bytes'', x.size_bytes, ''added_at'', x.created_at) order by x.created_at), ''[]'') from public.operator_pictures x where x.operator_id = me),
    ''profile_addresses'', (select coalesce(jsonb_agg(jsonb_build_object(''address'', a.address, ''in_use'', a.current, ''chosen_at'', a.created_at) order by a.created_at), ''[]'') from public.operator_addresses a where a.operator_id = me),
    ''sign_ins'',');
end $$;

alter table public.operator_pictures enable row level security;
alter table public.operator_addresses enable row level security;
revoke all on table public.operator_pictures, public.operator_addresses from public, anon, authenticated;
grant select on public.operator_pictures, public.operator_addresses to authenticated;
grant select, insert, update, delete on public.operator_pictures, public.operator_addresses to service_role;
-- Only your own rows. Everybody else goes through the functions above.
create policy operator_pictures_select_own on public.operator_pictures for select to authenticated using (operator_id = (select auth.uid()) and (select public.strong_session()));
create policy operator_addresses_select_own on public.operator_addresses for select to authenticated using (operator_id = (select auth.uid()) and (select public.strong_session()));

revoke all on function public.operator_picture_gone(), public.operator_reported(), public.showcase_on_close(), public.can_see_operator_picture(public.operator_pictures), public.operator_picture_checked(uuid, integer) from public, anon, authenticated;
grant execute on function public.operator_picture_checked(uuid, integer) to service_role;
revoke all on function public.add_operator_picture(text, uuid, text, integer), public.remove_operator_picture(uuid), public.operator_pictures_for(uuid[], uuid[]), public.open_showcase_picture(uuid),
  public.set_operator_address(text), public.operator_at(text), public.report_operator(uuid, text) from public, anon;
grant execute on function public.add_operator_picture(text, uuid, text, integer), public.remove_operator_picture(uuid), public.operator_pictures_for(uuid[], uuid[]), public.open_showcase_picture(uuid),
  public.set_operator_address(text), public.operator_at(text), public.report_operator(uuid, text) to authenticated;
