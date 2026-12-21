-- =============================================================================
-- Private beta, part 3: introductions, private messages, the investor's own
-- checklist, and the document room. OFF for real members (switch
-- 'introductions'); sandbox logins can use it with each other.
--
--   * Either side asks, only the side that was asked can accept. Neither side
--     sees the investor's name before that: operators see a random INV
--     reference and only the preferences the investor chose to share.
--   * Messages are readable by the two sides only. Staff see a message only
--     if one side reports it, and then only the words reported.
--   * Files are PDFs in a private store. No login can read the store
--     directly: open_listing_file() decides, writes the view log, and server
--     code then makes a link that lasts one minute.
--   * Files can change only while the listing is being edited, so everything
--     an investor can open was there when staff checked the listing.
--   * Terms are not recorded here. The two sides agree them privately and then
--     start a loan record, as before.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- What an investor chooses to share. Off until they turn it on.
-- -----------------------------------------------------------------------------
create table public.investor_preferences (
  user_id    uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  -- Random, not derived from anything about the person.
  ref        text not null unique default 'INV-' || upper(substr(md5(gen_random_uuid()::text), 1, 8)),
  findable   boolean not null default false,
  strategies text[] not null default '{}' check (strategies <@ array['HMO', 'BRRR', 'Refurbishment', 'Commercial conversion', 'New build', 'Buy-to-let']),
  regions    text[] not null default '{}' check (regions <@ array['London', 'South East', 'South West', 'East of England', 'East Midlands', 'West Midlands', 'North West', 'North East', 'Yorkshire and the Humber', 'Wales', 'Scotland']),
  months_min integer not null default 6 check (months_min between 3 and 36),
  months_max integer not null default 24 check (months_max between 3 and 36),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (months_min <= months_max)
);

comment on table public.investor_preferences is
  'What an investor looks for. Operators see it only if findable is on, under a random reference and never with a name. Holds no amounts.';

create trigger investor_preferences_set_updated_at before update on public.investor_preferences
  for each row execute function public.set_updated_at();

create or replace function public.findable_investors()
returns table (ref text, strategies text[], regions text[], months_min integer, months_max integer, identity_checked_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select i.ref, i.strategies, i.regions, i.months_min, i.months_max,
         (select max(v.checked_at) from public.verification_checks v
           where v.user_id = i.user_id and v.kind = 'identity' and v.status = 'passed'
             and (v.expires_at is null or v.expires_at > now()))
  from public.investor_preferences i
  where i.findable and i.user_id <> auth.uid()
    and exists (select 1 from public.member_roles r where r.user_id = i.user_id and r.role = 'investor')
    and public.has_role('operator') and public.has_aal2()
    and public.feature_open_with('introductions', i.user_id)
  order by i.ref;
$$;

-- -----------------------------------------------------------------------------
-- introductions
-- -----------------------------------------------------------------------------
create table public.introductions (
  id           uuid primary key default gen_random_uuid(),
  listing_id   uuid not null references public.listings (id),
  investor_id  uuid references public.profiles (id) on delete set null,
  operator_id  uuid references public.profiles (id) on delete set null,
  investor_ref text not null,
  started_by   text not null check (started_by in ('investor', 'operator')),
  status       text not null default 'requested' check (status in ('requested', 'accepted', 'declined', 'withdrawn', 'ended')),
  created_at   timestamptz not null default now(),
  accepted_at  timestamptz,
  closed_at    timestamptz
);
create unique index introductions_one_open on public.introductions (listing_id, investor_id) where status in ('requested', 'accepted');
create index introductions_investor_idx on public.introductions (investor_id);
create index introductions_operator_idx on public.introductions (operator_id);

comment on table public.introductions is
  'One investor and one operator about one listing. Not readable directly: my_introductions() shows each side only what it may see.';

create table public.introduction_messages (
  id              bigint generated always as identity primary key,
  introduction_id uuid not null references public.introductions (id) on delete cascade,
  sender          text not null check (sender in ('investor', 'operator')),
  body            text not null check (char_length(body) <= 2000),
  created_at      timestamptz not null default now(),
  removed_at      timestamptz
);
create index introduction_messages_intro_idx on public.introduction_messages (introduction_id, id);

comment on table public.introduction_messages is
  'Private messages, readable by the two sides only, not staff. Staff can blank one after a report; removed_at then shows it was removed.';

create table public.introduction_checklist (
  introduction_id uuid not null references public.introductions (id) on delete cascade,
  item            text not null check (item in ('documents', 'visit', 'legal', 'financial', 'risk')),
  done_at         timestamptz not null default now(),
  primary key (introduction_id, item)
);

comment on table public.introduction_checklist is
  'The investor''s own checklist. Nobody else can read it, including the operator and staff.';

-- Which side of this introduction is the signed-in member on? Null means none,
-- or the feature is off for them. If the other side closed their account the
-- record stays readable, so the member's own access decides.
create or replace function public.introduction_side(p_introduction_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when i.investor_id = auth.uid() then 'investor' else 'operator' end
  from public.introductions i
  where i.id = p_introduction_id
    and auth.uid() in (i.investor_id, i.operator_id)
    and public.strong_session()
    and public.feature_open_with('introductions',
          coalesce(case when i.investor_id = auth.uid() then i.operator_id else i.investor_id end, auth.uid()));
$$;

create or replace function public.my_introductions()
returns table (id uuid, listing_id uuid, listing_title text, listing_live boolean, side text, started_by text, status text,
               investor_ref text, other_name text, other_company text, other_id uuid,
               created_at timestamptz, accepted_at timestamptz, closed_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select i.id, i.listing_id, l.title, l.status = 'published', s.side, i.started_by, i.status, i.investor_ref,
         case when s.side = 'investor' then coalesce(op.full_name, 'Former member')
              when i.accepted_at is not null then coalesce(inv.full_name, 'Former member') end,
         case when s.side = 'investor' then c.name end,
         case when s.side = 'investor' then i.operator_id end,
         i.created_at, i.accepted_at, i.closed_at
  from public.introductions i
  cross join lateral (select public.introduction_side(i.id) as side) s
  join public.listings l on l.id = i.listing_id
  left join public.profiles op on op.id = i.operator_id
  left join public.profiles inv on inv.id = i.investor_id
  left join lateral (select x.name from public.companies x where x.owner_id = i.operator_id order by x.checked_at desc limit 1) c on true
  where auth.uid() in (i.investor_id, i.operator_id) and s.side is not null and public.strong_session()
  order by coalesce(i.closed_at, i.accepted_at, i.created_at) desc;
$$;

-- Shared by both ways of asking. Not callable by members.
create or replace function public.open_introduction(p_listing public.listings, p_investor uuid, p_started_by text, p_note text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  note text := btrim(coalesce(p_note, ''));
  asker uuid := auth.uid();
  asked uuid := case when p_started_by = 'investor' then p_listing.operator_id else p_investor end;
  its_ref text;
  new_id uuid;
begin
  if char_length(note) not between 10 and 1000 then
    raise exception 'write a note of 10 to 1,000 characters saying why you are asking' using errcode = '22023';
  end if;
  -- One at a time per asker, so the daily limit cannot be raced.
  perform pg_advisory_xact_lock(hashtextextended('introductions:' || asker::text, 0));
  if (select count(*) from public.introductions i
       where i.created_at > now() - interval '1 day'
         and ((i.started_by = 'investor' and i.investor_id = asker) or (i.started_by = 'operator' and i.operator_id = asker))) >= 10 then
    raise exception 'you can ask for 10 introductions a day. Try again tomorrow' using errcode = '22023';
  end if;
  if exists (select 1 from public.introductions i where i.listing_id = p_listing.id and i.investor_id = p_investor
              and i.status in ('requested', 'accepted')) then
    raise exception 'there is already an open introduction about this development' using errcode = '22023';
  end if;
  -- A no is a no: the same side cannot ask again about the same development.
  if exists (select 1 from public.introductions i where i.listing_id = p_listing.id and i.investor_id = p_investor
              and i.status = 'declined' and i.started_by = p_started_by) then
    raise exception 'they have already declined an introduction about this development' using errcode = '22023';
  end if;
  insert into public.investor_preferences (user_id) values (p_investor) on conflict (user_id) do nothing;
  select p.ref into its_ref from public.investor_preferences p where p.user_id = p_investor;
  insert into public.introductions (listing_id, investor_id, operator_id, investor_ref, started_by)
  values (p_listing.id, p_investor, p_listing.operator_id, its_ref, p_started_by) returning id into new_id;
  insert into public.introduction_messages (introduction_id, sender, body) values (new_id, p_started_by, note);
  perform public.notify_member(asked, 'introduction_requested', new_id);
  perform public.write_audit('introduction.requested', 'introduction:' || new_id, null);
  return new_id;
end;
$$;

create or replace function public.request_introduction(p_listing_id uuid, p_note text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  l public.listings%rowtype;
begin
  if not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  -- live_listings() already checks the role, the switch and that it is published.
  if not exists (select 1 from public.live_listings() x where x.id = p_listing_id) then
    raise exception 'listing not found' using errcode = 'P0002';
  end if;
  select * into l from public.listings where id = p_listing_id for share;
  if l.status <> 'published' or not public.feature_open_with('introductions', l.operator_id) then
    raise exception 'introductions are switched off' using errcode = '42501';
  end if;
  return public.open_introduction(l, auth.uid(), 'investor', p_note);
end;
$$;

create or replace function public.invite_investor(p_listing_id uuid, p_ref text, p_note text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  l public.listings%rowtype;
  who uuid;
begin
  if not public.has_aal2() then raise exception 'operators need two-step sign-in for this' using errcode = '42501'; end if;
  select * into l from public.listings where id = p_listing_id and operator_id = auth.uid() for share;
  if not found or l.status <> 'published' then
    raise exception 'choose one of your published listings' using errcode = '22023';
  end if;
  if not exists (select 1 from public.findable_investors() f where f.ref = p_ref) then
    raise exception 'that investor is not open to introductions' using errcode = 'P0002';
  end if;
  select p.user_id into who from public.investor_preferences p where p.ref = p_ref;
  return public.open_introduction(l, who, 'operator', p_note);
end;
$$;

-- accept or decline (the side that was asked), withdraw (the side that asked),
-- or end (either side, any time after acceptance).
create or replace function public.change_introduction(p_introduction_id uuid, p_action text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  i public.introductions%rowtype;
  my_side text;
  other uuid;
begin
  if not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  my_side := public.introduction_side(p_introduction_id);
  if my_side is null then raise exception 'introduction not found' using errcode = 'P0002'; end if;
  select * into i from public.introductions where id = p_introduction_id for update;
  other := case when my_side = 'investor' then i.operator_id else i.investor_id end;

  if p_action in ('accept', 'decline') and i.status = 'requested' then
    if my_side = i.started_by then raise exception 'you asked for this introduction, so the other side has to answer' using errcode = '42501'; end if;
    if p_action = 'accept' then
      if other is null then raise exception 'the other person has closed their account' using errcode = '22023'; end if;
      if not exists (select 1 from public.listings l where l.id = i.listing_id and l.status = 'published') then
        raise exception 'this development is not published at the moment' using errcode = '22023';
      end if;
      update public.introductions set status = 'accepted', accepted_at = now() where id = i.id;
    else
      update public.introductions set status = 'declined', closed_at = now() where id = i.id;
    end if;
  elsif p_action = 'withdraw' and i.status = 'requested' then
    if my_side <> i.started_by then raise exception 'only the side that asked can withdraw' using errcode = '42501'; end if;
    update public.introductions set status = 'withdrawn', closed_at = now() where id = i.id;
  elsif p_action = 'end' and i.status = 'accepted' then
    update public.introductions set status = 'ended', closed_at = now() where id = i.id;
  else
    raise exception 'that cannot be done now. The introduction may have moved on' using errcode = '22023';
  end if;
  if other is not null then
    perform public.notify_member(other, 'introduction_' || case p_action when 'accept' then 'accepted' when 'decline' then 'declined' when 'withdraw' then 'withdrawn' else 'ended' end, i.id);
  end if;
  perform public.write_audit('introduction.' || p_action, 'introduction:' || i.id, null);
end;
$$;

create or replace function public.send_introduction_message(p_introduction_id uuid, p_body text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  text_in text := btrim(coalesce(p_body, ''));
  i public.introductions%rowtype;
  my_side text;
  other uuid;
begin
  if not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  my_side := public.introduction_side(p_introduction_id);
  if my_side is null then raise exception 'introduction not found' using errcode = 'P0002'; end if;
  select * into i from public.introductions where id = p_introduction_id for share;
  if i.status <> 'accepted' then raise exception 'messages are open only while both sides have accepted' using errcode = '22023'; end if;
  other := case when my_side = 'investor' then i.operator_id else i.investor_id end;
  if other is null then raise exception 'the other person has closed their account' using errcode = '22023'; end if;
  if char_length(text_in) not between 1 and 2000 then raise exception 'write a message of up to 2,000 characters' using errcode = '22023'; end if;
  insert into public.introduction_messages (introduction_id, sender, body) values (i.id, my_side, text_in);
  -- One unread "new message" notice per introduction is enough.
  if not exists (select 1 from public.notifications n where n.user_id = other and n.kind = 'introduction_message' and n.target_id = i.id and n.read_at is null) then
    perform public.notify_member(other, 'introduction_message', i.id);
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- Document room: files that belong to a listing
-- -----------------------------------------------------------------------------
create table public.listing_files (
  id           uuid primary key default gen_random_uuid(),
  listing_id   uuid not null references public.listings (id),
  kind         text not null check (kind in ('Valuation', 'Title', 'Planning', 'Costs', 'Insurance', 'Other')),
  file_name    text not null check (char_length(file_name) between 1 and 120),
  storage_path text not null unique,
  size_bytes   integer not null check (size_bytes between 1 and 10485760),
  created_at   timestamptz not null default now(),
  -- Set by server code once it has checked the stored file really is a PDF.
  ready_at     timestamptz,
  removed_at   timestamptz,
  -- Set by server code once the stored file itself is gone.
  purged_at    timestamptz
);
create index listing_files_listing_idx on public.listing_files (listing_id);

comment on table public.listing_files is
  'Papers about a property, for the document room. Never identity papers or bank statements. The file itself is in the private store "listing-files".';

create table public.listing_file_views (
  id              bigint generated always as identity primary key,
  file_id         uuid not null references public.listing_files (id) on delete cascade,
  introduction_id uuid references public.introductions (id) on delete set null,
  viewer          text not null check (viewer in ('investor', 'staff')),
  created_at      timestamptz not null default now()
);
create index listing_file_views_file_idx on public.listing_file_views (file_id);
create index listing_file_views_intro_idx on public.listing_file_views (introduction_id);

comment on table public.listing_file_views is
  'Who opened a file and when. Written before a link is made. The operator sees investor views; staff views are also in audit_log.';
create trigger listing_file_views_no_update before update on public.listing_file_views
  for each row when (old.introduction_id is not distinct from new.introduction_id) execute function public.append_only_block_changes();

-- Private: no storage policy is created, so no login can list, read or write
-- it. Only server code can, after the functions below say yes.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('listing-files', 'listing-files', false, 10485760, array['application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.owns_editable_listing(p_listing_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_aal2() and exists (
    select 1 from public.listings l
    where l.id = p_listing_id and l.operator_id = auth.uid() and l.status in ('draft', 'changes_requested'));
$$;

create or replace function public.add_listing_file(p_listing_id uuid, p_kind text, p_name text, p_size integer)
returns table (file_id uuid, storage_path text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_id uuid := gen_random_uuid();
begin
  if not public.has_aal2() or not public.owns_editable_listing(p_listing_id) then
    raise exception 'files can be added only while you are editing your own listing' using errcode = '42501';
  end if;
  perform 1 from public.listings l where l.id = p_listing_id for update;
  if p_kind is null or p_kind not in ('Valuation', 'Title', 'Planning', 'Costs', 'Insurance', 'Other') then
    raise exception 'choose what kind of file this is' using errcode = '22023';
  end if;
  if coalesce(p_name, '') !~* '^[^/\\[:cntrl:]]{1,116}\.pdf$' then raise exception 'choose a PDF with a name of up to 120 characters' using errcode = '22023'; end if;
  if p_size is null or p_size not between 1 and 10485760 then raise exception 'files can be up to 10 MB' using errcode = '22023'; end if;
  if (select count(*) from public.listing_files f where f.listing_id = p_listing_id and f.purged_at is null) >= 20 then
    raise exception 'a listing can hold 20 files. Delete one first' using errcode = '22023';
  end if;
  insert into public.listing_files (id, listing_id, kind, file_name, storage_path, size_bytes)
  values (new_id, p_listing_id, p_kind, p_name, p_listing_id || '/' || new_id || '.pdf', p_size);
  perform public.write_audit('file.added', 'listing:' || p_listing_id, null);
  return query select new_id, p_listing_id || '/' || new_id || '.pdf';
end;
$$;

-- Hides the file at once and returns where it is stored, so server code can
-- delete it. Safe to repeat if deleting the stored file failed the first time.
create or replace function public.remove_listing_file(p_file_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  f public.listing_files%rowtype;
begin
  if not public.has_aal2() then raise exception 'operators need two-step sign-in for this' using errcode = '42501'; end if;
  select * into f from public.listing_files where id = p_file_id and purged_at is null for update;
  if not found or not public.owns_editable_listing(f.listing_id) then
    raise exception 'files can be deleted only while you are editing your own listing' using errcode = '42501';
  end if;
  if f.removed_at is null then
    update public.listing_files set removed_at = now() where id = f.id;
    perform public.write_audit('file.removed', 'listing:' || f.listing_id, null);
  end if;
  return f.storage_path;
end;
$$;

-- Server code only: the stored file was checked, or is gone.
create or replace function public.listing_file_checked(p_file_id uuid, p_size integer)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.listing_files set ready_at = now(), size_bytes = p_size where id = p_file_id and ready_at is null and removed_at is null;
$$;
create or replace function public.listing_file_purged(p_file_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Nobody opened it, so there is nothing to keep. Otherwise the name and view log stay.
  delete from public.listing_files f where f.id = p_file_id and f.removed_at is not null
    and not exists (select 1 from public.listing_file_views v where v.file_id = f.id);
  update public.listing_files set purged_at = now() where id = p_file_id and removed_at is not null;
end;
$$;

-- Decides whether this member may open the file, writes the log, and returns
-- where it is stored. The path opens nothing by itself.
create or replace function public.open_listing_file(p_file_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  f public.listing_files%rowtype;
  l public.listings%rowtype;
  intro uuid;
begin
  if not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  select * into f from public.listing_files where id = p_file_id and ready_at is not null and removed_at is null;
  if not found then raise exception 'file not found' using errcode = 'P0002'; end if;
  select * into l from public.listings where id = f.listing_id;
  if l.operator_id = auth.uid() and public.has_aal2() then
    return f.storage_path;
  end if;
  if public.is_staff_aal2() and l.status <> 'draft' then
    insert into public.listing_file_views (file_id, viewer) values (f.id, 'staff');
    perform public.write_audit('file.opened', 'listing:' || l.id, null);
    return f.storage_path;
  end if;
  select i.id into intro from public.introductions i
   where i.listing_id = l.id and i.investor_id = auth.uid() and i.status = 'accepted'
     and l.status in ('published', 'closed') and public.introduction_side(i.id) = 'investor';
  if intro is null then raise exception 'file not found' using errcode = 'P0002'; end if;
  insert into public.listing_file_views (file_id, introduction_id, viewer) values (f.id, intro, 'investor');
  return f.storage_path;
end;
$$;

-- The document room for one introduction. The operator also sees when the
-- investor last opened each file.
create or replace function public.introduction_files(p_introduction_id uuid)
returns table (id uuid, kind text, file_name text, size_bytes integer, added_at timestamptz, last_opened_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select f.id, f.kind, f.file_name, f.size_bytes, f.created_at,
         (select max(v.created_at) from public.listing_file_views v where v.file_id = f.id and v.introduction_id = i.id)
  from public.introductions i
  join public.listings l on l.id = i.listing_id and l.status in ('published', 'closed')
  join public.listing_files f on f.listing_id = l.id and f.ready_at is not null and f.removed_at is null
  where i.id = p_introduction_id and i.status = 'accepted' and public.strong_session()
    and public.introduction_side(i.id) is not null
  order by f.kind, f.file_name;
$$;

-- -----------------------------------------------------------------------------
-- Reports about an introduction, or about one message in it
-- -----------------------------------------------------------------------------
create or replace function public.report_introduction(p_introduction_id uuid, p_message_id bigint, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  reason text := btrim(coalesce(p_reason, ''));
  my_side text;
  quoted text;
begin
  if not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  my_side := public.introduction_side(p_introduction_id);
  if my_side is null then raise exception 'introduction not found' using errcode = 'P0002'; end if;
  if char_length(reason) not between 5 and 1000 then
    raise exception 'say what is wrong in 5 to 1,000 characters' using errcode = '22023';
  end if;
  if p_message_id is not null then
    select m.body into quoted from public.introduction_messages m
     where m.id = p_message_id and m.introduction_id = p_introduction_id and m.sender <> my_side and m.removed_at is null;
    if not found then raise exception 'message not found' using errcode = 'P0002'; end if;
  end if;
  insert into public.content_reports (reporter_id, target_type, target_id, reason, quoted)
  values (auth.uid(), case when p_message_id is null then 'introduction' else 'message' end,
          coalesce(p_message_id::text, p_introduction_id::text), reason, quoted)
  on conflict do nothing;
  perform public.write_audit('report.made', 'introduction:' || p_introduction_id, null);
end;
$$;

-- As in part 1, and now also blanks a reported message or ends a reported
-- introduction.
create or replace function public.decide_report(p_report_id uuid, p_outcome text, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.content_reports%rowtype;
  l public.listings%rowtype;
  i public.introductions%rowtype;
  m public.introduction_messages%rowtype;
  author uuid;
  note text := btrim(coalesce(p_note, ''));
begin
  if not public.is_staff_aal2() then
    raise exception 'staff with two-step sign-in only' using errcode = '42501';
  end if;
  if p_outcome is null or p_outcome not in ('removed', 'no_action') then
    raise exception 'choose an outcome' using errcode = '22023';
  end if;
  if char_length(note) not between 5 and 1000 then
    raise exception 'give a reason of 5 to 1,000 characters' using errcode = '22023';
  end if;
  select * into r from public.content_reports where id = p_report_id and status = 'open' for update;
  if not found then raise exception 'this report has already been answered' using errcode = 'P0002'; end if;
  if p_outcome = 'removed' and r.target_type = 'listing' then
    select * into l from public.listings where id = r.target_id::uuid for update;
    if found and l.status = 'published' then
      update public.listings set status = 'changes_requested', published_at = null where id = l.id;
      insert into public.listing_events (listing_id, kind, reason) values (l.id, 'removed_by_staff', note);
      perform public.notify_member(l.operator_id, 'listing_removed', l.id);
    end if;
  elsif p_outcome = 'removed' and r.target_type = 'message' then
    select * into m from public.introduction_messages where id = r.target_id::bigint for update;
    if found and m.removed_at is null then
      update public.introduction_messages set body = '', removed_at = now() where id = m.id;
      select case when m.sender = 'investor' then x.investor_id else x.operator_id end into author
        from public.introductions x where x.id = m.introduction_id;
      if author is not null then perform public.notify_member(author, 'message_removed', m.introduction_id); end if;
    end if;
  elsif p_outcome = 'removed' and r.target_type = 'introduction' then
    select * into i from public.introductions where id = r.target_id::uuid for update;
    if found and i.status in ('requested', 'accepted') then
      update public.introductions set status = 'ended', closed_at = now() where id = i.id;
      if i.investor_id is not null then perform public.notify_member(i.investor_id, 'introduction_ended_by_staff', i.id); end if;
      if i.operator_id is not null then perform public.notify_member(i.operator_id, 'introduction_ended_by_staff', i.id); end if;
    end if;
  end if;
  update public.content_reports set status = p_outcome, staff_note = note, decided_at = now() where id = r.id;
  if r.reporter_id is not null then perform public.notify_member(r.reporter_id, 'report_answered', null); end if;
  perform public.write_audit('report.' || p_outcome, 'report:' || r.id, note);
end;
$$;

-- =============================================================================
-- Row level security and privileges
-- =============================================================================
alter table public.investor_preferences   enable row level security;
alter table public.introductions          enable row level security;
alter table public.introduction_messages  enable row level security;
alter table public.introduction_checklist enable row level security;
alter table public.listing_files          enable row level security;
alter table public.listing_file_views     enable row level security;

create policy investor_preferences_select_own on public.investor_preferences
  for select to authenticated using (user_id = (select auth.uid()) and (select public.strong_session()));
create policy investor_preferences_insert_own on public.investor_preferences
  for insert to authenticated with check (user_id = (select auth.uid()) and (select public.has_role('investor')) and (select public.strong_session()));
create policy investor_preferences_update_own on public.investor_preferences
  for update to authenticated using (user_id = (select auth.uid()) and (select public.strong_session()))
  with check (user_id = (select auth.uid()) and (select public.strong_session()));

create policy introduction_messages_select_sides on public.introduction_messages
  for select to authenticated using (public.introduction_side(introduction_id) is not null);

create policy introduction_checklist_select on public.introduction_checklist
  for select to authenticated using (public.introduction_side(introduction_id) = 'investor');
create policy introduction_checklist_insert on public.introduction_checklist
  for insert to authenticated with check (public.introduction_side(introduction_id) = 'investor');
create policy introduction_checklist_delete on public.introduction_checklist
  for delete to authenticated using (public.introduction_side(introduction_id) = 'investor');

-- Owner and staff read through the listing's own rules. Investors use introduction_files().
create policy listing_files_select on public.listing_files
  for select to authenticated
  using (exists (select 1 from public.listings l where l.id = listing_id));

revoke all on table public.investor_preferences, public.introductions, public.introduction_messages,
  public.introduction_checklist, public.listing_files, public.listing_file_views from public, anon, authenticated;
grant select on public.investor_preferences, public.introduction_messages, public.introduction_checklist, public.listing_files to authenticated;
grant insert (findable, strategies, regions, months_min, months_max), update (findable, strategies, regions, months_min, months_max)
  on public.investor_preferences to authenticated;
grant insert (introduction_id, item), delete on public.introduction_checklist to authenticated;
-- Server code uses the functions, never these tables, and never reads messages.
revoke all on table public.introductions, public.introduction_messages, public.introduction_checklist, public.listing_file_views from service_role;
revoke insert, update, delete, truncate on public.listing_files from service_role;

revoke all on function public.open_introduction(public.listings, uuid, text, text) from public, anon, authenticated, service_role;
revoke all on function public.listing_file_checked(uuid, integer) from public, anon, authenticated;
revoke all on function public.listing_file_purged(uuid)           from public, anon, authenticated;
grant execute on function public.listing_file_checked(uuid, integer) to service_role;
grant execute on function public.listing_file_purged(uuid)           to service_role;

do $$
declare f text;
begin
  foreach f in array array[
    'findable_investors()', 'introduction_side(uuid)', 'my_introductions()', 'request_introduction(uuid, text)',
    'invite_investor(uuid, text, text)', 'change_introduction(uuid, text)', 'send_introduction_message(uuid, text)',
    'owns_editable_listing(uuid)', 'add_listing_file(uuid, text, text, integer)', 'remove_listing_file(uuid)',
    'open_listing_file(uuid)', 'introduction_files(uuid)', 'report_introduction(uuid, bigint, text)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end;
$$;
