-- =============================================================================
-- Fuller sign-up details for both sides, and a contact form that is saved.
--
--   1. operator_businesses: limited company or LLP, partnership, or sole
--      trader. Someone with no company number can now send a listing. Their
--      profile says there is no Companies House record to check.
--   2. past_projects: an operator's own history, SELF-REPORTED, kept apart
--      from loan records. A project is a private draft until it is added to
--      the profile. After that it cannot be deleted, a problem can be added
--      but not taken off, and the figures before each correction are kept.
--   3. past_project_pictures: photos of the building, in a private store.
--   4. investor_profiles: experience, category, how much they might lend, and
--      that they answered the risk questions. Only the investor reads it.
--   5. contact_messages: read and answered by staff. Members can send now.
--      Visitors with no account wait for the 'public_contact' switch, OFF
--      until the privacy notice is published (as the pilot email list does).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. What kind of business an operator is
-- -----------------------------------------------------------------------------
create table public.operator_businesses (
  user_id       uuid primary key references public.profiles (id) on delete cascade,
  business_type text not null check (business_type in ('limited_company', 'partnership', 'sole_trader')),
  trading_name  text not null default '' check (char_length(trading_name) <= 120),
  address       text not null default '' check (char_length(address) <= 300),
  trading_since integer check (trading_since between 1800 and 2200),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint no_register_so_details_needed check (
    business_type = 'limited_company' or (char_length(trading_name) >= 2 and char_length(address) >= 10 and trading_since is not null))
);
comment on table public.operator_businesses is
  'What an operator says about their business. Self-reported. The address is for the operator and staff only: a sole trader''s is often their home.';
create trigger operator_businesses_set_updated_at before update on public.operator_businesses
  for each row execute function public.set_updated_at();

create or replace function public.save_operator_business(p_type text, p_trading_name text, p_address text, p_since integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  trading text := btrim(coalesce(p_trading_name, ''));
  addr text := btrim(coalesce(p_address, ''));
begin
  if me is null or not public.has_aal2() then raise exception 'operators need two-step sign-in for this' using errcode = '42501'; end if;
  if not public.has_role('operator') then raise exception 'you need the operator role for this' using errcode = '42501'; end if;
  if p_type is null or p_type not in ('limited_company', 'partnership', 'sole_trader') then
    raise exception 'choose what kind of business you run' using errcode = '22023';
  end if;
  if p_type = 'limited_company' then
    -- Companies House has these.
    trading := ''; addr := ''; p_since := null;
  else
    if char_length(trading) not between 2 and 120 then raise exception 'enter the name you trade under' using errcode = '22023'; end if;
    if char_length(addr) not between 10 and 300 then raise exception 'enter your full business address' using errcode = '22023'; end if;
    if p_since is null or p_since not between 1900 and extract(year from current_date)::integer then
      raise exception 'enter the year you started trading' using errcode = '22023';
    end if;
  end if;
  insert into public.operator_businesses (user_id, business_type, trading_name, address, trading_since)
  values (me, p_type, trading, addr, p_since)
  on conflict (user_id) do update set business_type = excluded.business_type, trading_name = excluded.trading_name,
    address = excluded.address, trading_since = excluded.trading_since;
  perform public.write_audit('business.saved', 'member:' || me, 'type=' || p_type);
end;
$$;

-- The operator profile gains the self-reported business, and when it was last saved. Never the address.
drop view public.operator_public_profiles;
drop function public.operator_public_profiles_rows();
create function public.operator_public_profiles_rows()
returns table (
  id uuid, full_name text, location text, bio text,
  company_name text, company_number text, company_status text,
  has_insolvency_history boolean, accounts_overdue boolean, company_source text, company_checked_at timestamptz,
  business_type text, trading_name text, trading_since integer, business_saved_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.full_name, p.location, p.bio,
         c.name, c.company_number, c.status, c.has_insolvency_history, c.accounts_overdue, c.source, c.checked_at,
         b.business_type, nullif(b.trading_name, ''), b.trading_since, b.updated_at
  from public.profiles p
  join public.member_roles m on m.user_id = p.id and m.role = 'operator'
  left join public.companies c on c.owner_id = p.id
  left join public.operator_businesses b on b.user_id = p.id
  where (select public.member_uid()) is not null;
$$;
create view public.operator_public_profiles with (security_invoker = true) as
  select * from public.operator_public_profiles_rows();

-- -----------------------------------------------------------------------------
-- 2. Past projects
-- -----------------------------------------------------------------------------
-- The same words listing_problem() refuses. Null means the wording is fine.
create or replace function public.wording_problem(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select 'leave out rates, returns, profits and guarantees'
  where p_text ~* '([0-9]\s*%|\mper cent\M|\mpercent\M|\mreturns?\M|\myields?\M|\minterest\M|\mguarantee[ds]?\M|\mrisk[- ]free\M|\msafe\M|\mpassive income\M|\mroi\M|\mearn(s|ings)?\M|\mprofits?\M|\mp\.a\.|\mprotected\M)';
$$;

create table public.past_projects (
  id                 uuid primary key default gen_random_uuid(),
  operator_id        uuid not null references public.profiles (id) on delete cascade,
  status             text not null default 'draft' check (status in ('draft', 'added')),
  title              text not null check (char_length(title) between 3 and 120),
  strategy           text not null check (strategy in ('HMO', 'BRRR', 'Refurbishment', 'Commercial conversion', 'New build', 'Buy-to-let')),
  property_type      text not null check (property_type in ('Terraced house', 'Semi-detached house', 'Detached house', 'Flats', 'Mixed-use', 'Office building', 'Former mill', 'Land with planning')),
  town               text not null check (char_length(town) between 2 and 80),
  region             text not null check (region in ('London', 'South East', 'South West', 'East of England', 'East Midlands', 'West Midlands', 'North West', 'North East', 'Yorkshire and the Humber', 'Wales', 'Scotland')),
  started_on         date not null,
  ended_on           date not null,
  purchase_price     integer not null check (purchase_price between 0 and 100000000),
  works_cost         integer not null check (works_cost between 0 and 100000000),
  other_costs        integer not null check (other_costs between 0 and 100000000),
  ending             text not null check (ending in ('sold', 'refinanced', 'kept', 'none')),
  end_value          integer check (end_value between 1 and 500000000),
  problems           text[] not null default '{}' check (problems <@ array['late', 'over_budget', 'loss', 'lenders_late', 'lenders_short', 'stopped']),
  story              text not null default '' check (char_length(story) <= 1500),
  created_at         timestamptz not null default now(),
  added_at           timestamptz,
  wording_removed_at timestamptz,
  constraint ends_after_start check (ended_on >= started_on),
  constraint value_when_sold check (ending not in ('sold', 'refinanced') or end_value is not null)
);
create index past_projects_operator_idx on public.past_projects (operator_id);
comment on table public.past_projects is
  'An operator''s own account of a finished project. Self-reported and never mixed with loan records. Once added it cannot be deleted and a problem cannot be taken off.';

create table public.past_project_events (
  id         bigint generated always as identity primary key,
  project_id uuid not null references public.past_projects (id),
  kind       text not null check (kind in ('added', 'corrected', 'removed_by_staff')),
  as_was     jsonb,
  created_at timestamptz not null default now()
);
create index past_project_events_project_idx on public.past_project_events (project_id, id);
comment on table public.past_project_events is
  'Append-only history of a past project. A correction keeps the facts and figures as they were before it, not the wording.';
create trigger past_project_events_no_update_delete before update or delete on public.past_project_events
  for each row execute function public.append_only_block_changes();
create trigger past_project_events_no_truncate before truncate on public.past_project_events
  for each statement execute function public.append_only_block_changes();

-- Save a draft, add it to the profile, or correct one already added.
create or replace function public.save_past_project(p_id uuid, p_fields jsonb, p_add boolean)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  n public.past_projects;
  o public.past_projects%rowtype;
  now_added boolean;
begin
  if me is null or not public.has_aal2() then raise exception 'operators need two-step sign-in for this' using errcode = '42501'; end if;
  if not public.has_role('operator') then raise exception 'you need the operator role for this' using errcode = '42501'; end if;
  n := jsonb_populate_record(null::public.past_projects, coalesce(p_fields, '{}'));
  n.title := btrim(coalesce(n.title, ''));
  n.town := btrim(coalesce(n.town, ''));
  n.story := btrim(coalesce(n.story, ''));
  n.problems := coalesce(n.problems, '{}');
  if n.ended_on > current_date then raise exception 'past projects must have finished already' using errcode = '22023'; end if;
  if n.ended_on < n.started_on then raise exception 'the finish date is before the start date' using errcode = '22023'; end if;
  if n.ending in ('sold', 'refinanced') and n.end_value is null then raise exception 'enter the sale price or the value when refinanced' using errcode = '22023'; end if;
  if public.wording_problem(n.title || ' ' || n.story) is not null then raise exception '%', public.wording_problem(n.title || ' ' || n.story) using errcode = '22023'; end if;

  if p_id is not null then
    select * into o from public.past_projects where id = p_id and operator_id = me for update;
    if not found then raise exception 'not your project' using errcode = '42501'; end if;
    -- After staff remove the wording, only the facts can be corrected. Otherwise the same words could go straight back.
    if o.wording_removed_at is not null then n.title := o.title; n.story := o.story; end if;
  end if;
  now_added := coalesce(p_add, false) or o.status = 'added';
  if now_added and cardinality(n.problems) > 0 and char_length(n.story) < 20 and o.wording_removed_at is null then
    raise exception 'say what happened, in at least 20 characters' using errcode = '22023';
  end if;
  if o.status = 'added' and not (n.problems @> o.problems) then
    raise exception 'a problem on a project you have added stays on it' using errcode = '22023';
  end if;

  if p_id is null then
    -- Locks the profile row, so two saves at once cannot pass the limit.
    perform 1 from public.profiles p where p.id = me for update;
    if (select count(*) from public.past_projects x where x.operator_id = me) >= 50 then raise exception 'you can keep up to 50 past projects' using errcode = '22023'; end if;
    insert into public.past_projects (operator_id, title, strategy, property_type, town, region, started_on, ended_on, purchase_price, works_cost, other_costs, ending, end_value, problems, story)
    values (me, n.title, n.strategy, n.property_type, n.town, n.region, n.started_on, n.ended_on, n.purchase_price, n.works_cost, n.other_costs, n.ending, n.end_value, n.problems, n.story)
    returning id into p_id;
  else
    update public.past_projects set title = n.title, strategy = n.strategy, property_type = n.property_type, town = n.town, region = n.region,
      started_on = n.started_on, ended_on = n.ended_on, purchase_price = n.purchase_price, works_cost = n.works_cost, other_costs = n.other_costs,
      ending = n.ending, end_value = n.end_value, problems = n.problems, story = n.story
    where id = p_id;
  end if;
  if o.status = 'added' then
    insert into public.past_project_events (project_id, kind, as_was)
    values (p_id, 'corrected', to_jsonb(o) - array['id', 'operator_id', 'title', 'story', 'status', 'created_at', 'added_at', 'wording_removed_at']);
    perform public.write_audit('project.corrected', 'project:' || p_id, null);
  elsif now_added then
    update public.past_projects set status = 'added', added_at = now() where id = p_id;
    insert into public.past_project_events (project_id, kind) values (p_id, 'added');
    perform public.write_audit('project.added', 'project:' || p_id, null);
  end if;
  return p_id;
exception
  when not_null_violation or check_violation or invalid_text_representation or datetime_field_overflow or invalid_datetime_format or numeric_value_out_of_range then
    raise exception 'some answers are missing or out of range, please check each one' using errcode = '22023';
end;
$$;

-- -----------------------------------------------------------------------------
-- 3. Photos of past projects
-- -----------------------------------------------------------------------------
create table public.past_project_pictures (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references public.past_projects (id) on delete cascade,
  caption      text not null check (char_length(caption) between 3 and 120),
  storage_path text not null unique,
  size_bytes   integer not null check (size_bytes between 1 and 5242880),
  created_at   timestamptz not null default now(),
  ready_at     timestamptz
);
create index past_project_pictures_project_idx on public.past_project_pictures (project_id, created_at);
comment on table public.past_project_pictures is
  'Photos of the building only. The file is in the private store "project-photos", as a JPEG with no hidden details such as location. Shown once server code has checked it.';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('project-photos', 'project-photos', false, 5242880, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

alter table public.files_to_delete add column store text not null default 'listing-files' check (store in ('listing-files', 'project-photos'));

create or replace function public.add_project_picture(p_project_id uuid, p_caption text, p_size integer)
returns table (picture_id uuid, storage_path text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_id uuid := gen_random_uuid();
  words text := btrim(coalesce(p_caption, ''));
begin
  if not public.has_aal2() then raise exception 'operators need two-step sign-in for this' using errcode = '42501'; end if;
  perform 1 from public.past_projects x where x.id = p_project_id and x.operator_id = auth.uid() for update;
  if not found then raise exception 'not your project' using errcode = '42501'; end if;
  if exists (select 1 from public.past_projects x where x.id = p_project_id and x.wording_removed_at is not null) then
    raise exception 'staff removed the photos on this project, so it cannot have new ones' using errcode = '42501';
  end if;
  if char_length(words) not between 3 and 120 then raise exception 'say what the photo shows, in 3 to 120 characters' using errcode = '22023'; end if;
  if public.wording_problem(words) is not null then raise exception '%', public.wording_problem(words) using errcode = '22023'; end if;
  if p_size is null or p_size not between 1 and 5242880 then raise exception 'photos can be up to 5 MB' using errcode = '22023'; end if;
  if (select count(*) from public.past_project_pictures x where x.project_id = p_project_id) >= 6 then
    raise exception 'a project can hold 6 photos. Delete one first' using errcode = '22023';
  end if;
  insert into public.past_project_pictures (id, project_id, caption, storage_path, size_bytes)
  values (new_id, p_project_id, words, p_project_id || '/' || new_id || '.jpg', p_size);
  perform public.write_audit('project_photo.added', 'project:' || p_project_id, null);
  return query select new_id, p_project_id || '/' || new_id || '.jpg';
end;
$$;

-- The row goes now. The stored file is deleted by server code, from the queue.
create or replace function public.remove_project_picture(p_picture_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  f public.past_project_pictures%rowtype;
begin
  if not public.has_aal2() then raise exception 'operators need two-step sign-in for this' using errcode = '42501'; end if;
  delete from public.past_project_pictures x using public.past_projects p
   where x.id = p_picture_id and p.id = x.project_id and p.operator_id = auth.uid() returning x.* into f;
  if not found then raise exception 'not your photo' using errcode = '42501'; end if;
  insert into public.files_to_delete (storage_path, store) values (f.storage_path, 'project-photos') on conflict do nothing;
  perform public.write_audit('project_photo.removed', 'project:' || f.project_id, null);
  return f.storage_path;
end;
$$;

create or replace function public.project_picture_checked(p_picture_id uuid, p_size integer)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.past_project_pictures set ready_at = now(), size_bytes = p_size where id = p_picture_id and ready_at is null;
$$;

-- Who may see an operator's past projects: the operator, and investors the
-- listings feature is open with. Staff see them so they can answer a report.
create or replace function public.can_see_past_projects(p_operator_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.strong_session() and (
    p_operator_id = auth.uid() or public.is_staff_aal2()
    or (public.has_role('investor') and public.feature_open_with('listings', p_operator_id)));
$$;

create or replace function public.operator_past_projects(p_operator_id uuid)
returns table (id uuid, title text, strategy text, property_type text, town text, region text, started_on date, ended_on date,
               purchase_price integer, works_cost integer, other_costs integer, ending text, end_value integer, problems text[],
               story text, wording_removed boolean, added_at timestamptz, corrected_at timestamptz, pictures jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.title, p.strategy, p.property_type, p.town, p.region, p.started_on, p.ended_on,
         p.purchase_price, p.works_cost, p.other_costs, p.ending, p.end_value, p.problems,
         p.story, p.wording_removed_at is not null, p.added_at,
         (select max(e.created_at) from public.past_project_events e where e.project_id = p.id and e.kind = 'corrected'),
         (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'caption', x.caption) order by x.created_at), '[]')
            from public.past_project_pictures x where x.project_id = p.id and x.ready_at is not null)
  from public.past_projects p
  where p.operator_id = p_operator_id and p.status = 'added'
    and public.strong_session() and public.can_see_past_projects(p.operator_id)
  order by p.ended_on desc, p.id;
$$;

-- The stored path, if this person may see the photo now. A draft's photos are the operator's alone.
create or replace function public.open_project_picture(p_picture_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  path text;
begin
  if not public.strong_session() then return null; end if;
  select x.storage_path into path from public.past_project_pictures x join public.past_projects p on p.id = x.project_id
  where x.id = p_picture_id and x.ready_at is not null
    and (p.operator_id = auth.uid() or (p.status = 'added' and public.can_see_past_projects(p.operator_id)));
  if path is not null and public.is_staff_aal2() then perform public.write_audit('project_photo.opened_by_staff', 'photo:' || p_picture_id, null); end if;
  return path;
end;
$$;

create or replace function public.erase_past_project(p_project_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform set_config('cosignal.erasing_project', p_project_id::text, true);
  insert into public.files_to_delete (storage_path, store)
  select x.storage_path, 'project-photos' from public.past_project_pictures x where x.project_id = p_project_id on conflict do nothing;
  delete from public.past_project_events where project_id = p_project_id;
  delete from public.past_projects where id = p_project_id; -- photos go with it
  perform set_config('cosignal.erasing_project', '', true);
end;
$$;

create or replace function public.delete_project_draft(p_project_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.has_aal2() then raise exception 'operators need two-step sign-in for this' using errcode = '42501'; end if;
  perform 1 from public.past_projects x where x.id = p_project_id and x.operator_id = auth.uid() and x.status = 'draft' for update;
  if not found then raise exception 'only a draft can be deleted' using errcode = '42501'; end if;
  perform public.erase_past_project(p_project_id);
  perform public.write_audit('project.draft_deleted', 'project:' || p_project_id, null);
end;
$$;

-- Reports: the wording and photos can go; the facts, figures and problems stay.
alter table public.content_reports drop constraint content_reports_target_type_check;
alter table public.content_reports add constraint content_reports_target_type_check
  check (target_type in ('listing', 'introduction', 'message', 'review', 'update', 'past_project'));

create or replace function public.report_past_project(p_project_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  reason text := btrim(coalesce(p_reason, ''));
  words text;
begin
  if not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  if char_length(reason) not between 5 and 1000 then raise exception 'say what is wrong in 5 to 1,000 characters' using errcode = '22023'; end if;
  select left(p.title || E'\n\n' || p.story, 2000) into words from public.past_projects p
   where p.id = p_project_id and p.status = 'added' and p.operator_id <> auth.uid() and public.can_see_past_projects(p.operator_id);
  if words is null then raise exception 'not found' using errcode = 'P0002'; end if;
  insert into public.content_reports (reporter_id, target_type, target_id, reason, quoted) values (auth.uid(), 'past_project', p_project_id::text, reason, words)
  on conflict do nothing;
  perform public.write_audit('report.made', 'past_project:' || p_project_id, null);
end;
$$;

create or replace function public.past_project_reported()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner uuid;
begin
  if new.target_type <> 'past_project' or new.status <> 'removed' or old.status <> 'open' then return null; end if;
  update public.past_projects set title = 'Past project', story = '', wording_removed_at = now()
   where id = new.target_id::uuid returning operator_id into owner;
  if owner is null then return null; end if;
  insert into public.files_to_delete (storage_path, store)
  select x.storage_path, 'project-photos' from public.past_project_pictures x where x.project_id = new.target_id::uuid on conflict do nothing;
  delete from public.past_project_pictures where project_id = new.target_id::uuid;
  insert into public.past_project_events (project_id, kind) values (new.target_id::uuid, 'removed_by_staff');
  perform public.notify_member(owner, 'project_wording_removed', new.target_id::uuid);
  return null;
end;
$$;
create trigger past_project_reported after update of status on public.content_reports
  for each row execute function public.past_project_reported();

-- -----------------------------------------------------------------------------
-- 4. The investor questionnaire
-- -----------------------------------------------------------------------------
create table public.investor_profiles (
  user_id       uuid primary key references public.profiles (id) on delete cascade,
  experience    text not null check (experience in ('none', 'some', 'regular')),
  category      text not null check (category in ('hnw', 'sophisticated', 'restricted', 'unsure')),
  capital_band  text not null check (capital_band in ('10-50', '50-100', '100-250', '250+')),
  risks_read_at timestamptz not null default now(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
comment on table public.investor_profiles is
  'An investor''s own answers. Self-declared; we do not assess them or decide anything from them. Read by the investor only: no operator, and no staff page.';
create trigger investor_profiles_set_updated_at before update on public.investor_profiles
  for each row execute function public.set_updated_at();

create or replace function public.save_investor_profile(p_experience text, p_category text, p_capital_band text, p_risks_read boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null or not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  if not public.has_role('investor') then raise exception 'you need the investor role for this' using errcode = '42501'; end if;
  if p_risks_read is distinct from true then raise exception 'answer the questions about risk first' using errcode = '22023'; end if;
  if p_experience is null or p_experience not in ('none', 'some', 'regular') or p_category is null or p_category not in ('hnw', 'sophisticated', 'restricted', 'unsure')
     or p_capital_band is null or p_capital_band not in ('10-50', '50-100', '100-250', '250+') then
    raise exception 'answer every question' using errcode = '22023';
  end if;
  insert into public.investor_profiles (user_id, experience, category, capital_band) values (me, p_experience, p_category, p_capital_band)
  on conflict (user_id) do update set experience = excluded.experience, category = excluded.category, capital_band = excluded.capital_band, risks_read_at = now();
  -- Never the answers themselves: staff can read the log.
  perform public.write_audit('questionnaire.saved', 'member:' || me, null);
end;
$$;

-- -----------------------------------------------------------------------------
-- 5. Contact form
-- -----------------------------------------------------------------------------
alter table public.platform_switches drop constraint platform_switches_key_check;
alter table public.platform_switches add constraint platform_switches_key_check
  check (key in ('listings', 'introductions', 'open_sign_up', 'public_contact'));
insert into public.platform_switches (key) values ('public_contact');

create table public.contact_messages (
  id          uuid primary key default gen_random_uuid(),
  member_id   uuid references public.profiles (id) on delete cascade,
  email       text not null check (char_length(email) between 3 and 254 and email like '%_@_%'),
  topic       text not null check (topic in ('Signing in or my account', 'A company or business check', 'A loan record', 'Privacy or my data', 'A complaint', 'Something else')),
  body        text not null check (char_length(body) between 10 and 3000),
  status      text not null default 'open' check (status in ('open', 'answered')),
  staff_note  text check (staff_note is null or char_length(staff_note) <= 1000),
  created_at  timestamptz not null default now(),
  answered_at timestamptz
);
create index contact_messages_open_idx on public.contact_messages (created_at) where status = 'open';
comment on table public.contact_messages is
  'Messages from the contact form. Read by staff only, and answered by email.';

-- May this visitor use the form? Also true for a member who has lost their
-- authenticator app: that is when they need it.
create or replace function public.contact_form_open()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case when auth.uid() is not null then not public.is_closed(auth.uid())
    else coalesce((select s.enabled from public.platform_switches s where s.key = 'public_contact'), false) end;
$$;

create or replace function public.send_contact_message(p_email text, p_topic text, p_body text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  e text := lower(btrim(coalesce(p_email, '')));
  words text := btrim(coalesce(p_body, ''));
begin
  if not public.contact_form_open() then raise exception 'sign in to send us a message' using errcode = '42501'; end if;
  -- A member's address comes from their login, so nobody can write as someone else.
  if me is not null then select lower(u.email) into e from auth.users u where u.id = me; end if;
  if e is null or char_length(e) not between 3 and 254 or e not like '%_@_%' then raise exception 'enter a valid email address' using errcode = '22023'; end if;
  if p_topic is null or p_topic not in ('Signing in or my account', 'A company or business check', 'A loan record', 'Privacy or my data', 'A complaint', 'Something else') then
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
  insert into public.contact_messages (member_id, email, topic, body) values (me, e, p_topic, words);
end;
$$;

create or replace function public.answer_contact_message(p_message_id uuid, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  note text := btrim(coalesce(p_note, ''));
begin
  if not public.is_staff_aal2() then raise exception 'staff with two-step sign-in only' using errcode = '42501'; end if;
  if char_length(note) not between 5 and 1000 then raise exception 'say what you did in 5 to 1,000 characters' using errcode = '22023'; end if;
  update public.contact_messages set status = 'answered', staff_note = note, answered_at = now() where id = p_message_id and status = 'open';
  if not found then raise exception 'this message has already been answered' using errcode = 'P0002'; end if;
  perform public.write_audit('contact.answered', 'contact:' || p_message_id, null);
end;
$$;

-- -----------------------------------------------------------------------------
-- 6. The functions that must know about all this
-- -----------------------------------------------------------------------------
alter table public.retention_periods drop constraint retention_periods_kind_check;
alter table public.retention_periods add constraint retention_periods_kind_check
  check (kind in ('loan_records', 'loan_records_negative', 'introductions', 'checks', 'reports', 'audit_log', 'notifications', 'invitations', 'pilot_list', 'contact_messages'));
insert into public.retention_periods (kind, keep_for) values ('contact_messages', '12 months'); -- a draft, switched off like the rest

-- Edits in place, so nothing else in these long functions can change by
-- accident. Each one fails loudly if the words it looks for are not there.
do $$
declare
  edit record;
  def text;
begin
  for edit in select * from (values
    -- History of a past project opens only inside erase_past_project().
    ('public.append_only_block_changes()',
     '  end if;
  raise exception ''% is append-only',
     '    if tg_table_name = ''past_project_events'' and r ->> ''project_id'' = nullif(current_setting(''cosignal.erasing_project'', true), '''') then
      return old;
    end if;
  end if;
  raise exception ''% is append-only'),
    -- A sole trader or partnership has no Companies House record to check.
    ('public.change_listing(uuid, text)',
     'if not exists (select 1 from public.companies c where c.owner_id = me) then
      raise exception ''check your company on Companies House first''',
     'if not exists (select 1 from public.companies c where c.owner_id = me)
       and not exists (select 1 from public.operator_businesses b where b.user_id = me and b.business_type <> ''limited_company'') then
      raise exception ''tell us about your business first: check your company, or fill in your sole trader or partnership details'''),
    ('public.close_account(uuid)',
     '  delete from public.verification_checks where user_id = p_user;',
     '  delete from public.verification_checks where user_id = p_user;
  delete from public.operator_businesses where user_id = p_user;
  perform public.erase_past_project(x.id) from public.past_projects x where x.operator_id = p_user;
  delete from public.investor_profiles where user_id = p_user;
  delete from public.contact_messages where member_id = p_user
     or (member_id is null and email = (select lower(u.email) from auth.users u where u.id = p_user));'),
    ('public.clean_up_queue()',
     'from public.files_to_delete f order by f.added_at limit 500) q),',
     'from public.files_to_delete f where f.store = ''listing-files'' order by f.added_at limit 500) q),
    ''photos'', (select coalesce(jsonb_agg(q.storage_path), ''[]'') from (select f.storage_path from public.files_to_delete f where f.store = ''project-photos'' order by f.added_at limit 500) q),'),
    ('public.retention_due(text, interval)',
     '    when ''pilot_list'' then',
     '    when ''contact_messages'' then
      return query select c.id::text from public.contact_messages c where c.answered_at < cutoff;
    when ''pilot_list'' then'),
    ('public.run_retention()',
     '      when ''pilot_list'' then',
     '      when ''contact_messages'' then delete from public.contact_messages c where c.id = any (ids::uuid[]);
      when ''pilot_list'' then'),
    ('public.export_my_data()',
     '    ''investor_preferences'', (select',
     '    ''business'', (select to_jsonb(b) - ''user_id'' from public.operator_businesses b where b.user_id = me),
    ''past_projects'', (select coalesce(jsonb_agg(to_jsonb(p) - array[''id'', ''operator_id''] || jsonb_build_object(
        ''history'', (select coalesce(jsonb_agg(jsonb_build_object(''event'', e.kind, ''before_the_change'', e.as_was, ''at'', e.created_at) order by e.id), ''[]'') from public.past_project_events e where e.project_id = p.id),
        ''photos'', (select coalesce(jsonb_agg(jsonb_build_object(''caption'', x.caption, ''size_bytes'', x.size_bytes, ''added_at'', x.created_at) order by x.created_at), ''[]'') from public.past_project_pictures x where x.project_id = p.id)
        ) order by p.created_at), ''[]'') from public.past_projects p where p.operator_id = me),
    ''investor_questionnaire'', (select to_jsonb(q) - ''user_id'' from public.investor_profiles q where q.user_id = me),
    ''messages_to_us'', (select coalesce(jsonb_agg(jsonb_build_object(''about'', c.topic, ''message'', c.body, ''email'', c.email, ''sent_at'', c.created_at, ''answered_at'', c.answered_at) order by c.created_at), ''[]'') from public.contact_messages c where c.member_id = me),
    ''investor_preferences'', (select')
  ) as t(fn, was, becomes) loop
    def := pg_get_functiondef(edit.fn::regprocedure);
    if (length(def) - length(replace(def, edit.was, ''))) <> length(edit.was) then
      raise exception '% has changed; check this migration', edit.fn;
    end if;
    execute replace(def, edit.was, edit.becomes);
  end loop;
end;
$$;

-- Staff see the business an operator described, and every company number they have checked.
drop function public.listing_review_queue();
create function public.listing_review_queue()
returns table (listing public.listings, operator_name text, company_name text, company_number text,
               company_status text, has_insolvency_history boolean, accounts_overdue boolean,
               director_match boolean, sandbox boolean, business_type text, trading_name text, business_address text, trading_since integer, companies_checked text)
language sql
stable
security definer
set search_path = ''
as $$
  select l, p.full_name, c.name, c.company_number, c.status, c.has_insolvency_history, c.accounts_overdue,
         exists (select 1 from public.company_officers o where o.company_id = c.id and o.matches_owner and o.resigned_on is null),
         exists (select 1 from public.sandbox_members s where s.user_id = l.operator_id),
         b.business_type, nullif(b.trading_name, ''), nullif(b.address, ''), b.trading_since,
         -- So that unlinking a company with a poor record, then calling yourself a sole trader, does not go unnoticed.
         (select string_agg(distinct v.provider_ref, ', ') from public.verification_checks v where v.user_id = l.operator_id and v.kind = 'company')
  from public.listings l
  join public.profiles p on p.id = l.operator_id
  left join public.operator_businesses b on b.user_id = l.operator_id
  left join lateral (select * from public.companies x where x.owner_id = l.operator_id order by x.checked_at desc limit 1) c on true
  where l.status = 'in_review' and public.is_staff_aal2()
  order by l.updated_at;
$$;

-- =============================================================================
-- Row level security and privileges. Every write goes through a function.
-- =============================================================================
alter table public.operator_businesses   enable row level security;
alter table public.past_projects         enable row level security;
alter table public.past_project_events   enable row level security;
alter table public.past_project_pictures enable row level security;
alter table public.investor_profiles     enable row level security;
alter table public.contact_messages      enable row level security;

create policy operator_businesses_select on public.operator_businesses
  for select to authenticated using ((user_id = (select auth.uid()) and (select public.strong_session())) or (select public.is_staff_aal2()));
create policy past_projects_select on public.past_projects
  for select to authenticated using ((operator_id = (select auth.uid()) and (select public.strong_session())) or (status = 'added' and (select public.is_staff_aal2())));
create policy past_project_events_select on public.past_project_events
  for select to authenticated using (exists (select 1 from public.past_projects p where p.id = project_id));
create policy past_project_pictures_select on public.past_project_pictures
  for select to authenticated using (exists (select 1 from public.past_projects p where p.id = project_id));
create policy investor_profiles_select_own on public.investor_profiles
  for select to authenticated using (user_id = (select auth.uid()) and (select public.strong_session()));
create policy contact_messages_select_staff on public.contact_messages
  for select to authenticated using ((select public.is_staff_aal2()));

revoke all on table public.operator_businesses, public.past_projects, public.past_project_events, public.past_project_pictures,
  public.investor_profiles, public.contact_messages from public, anon, authenticated, service_role;
grant select on public.operator_businesses, public.past_projects, public.past_project_events, public.past_project_pictures,
  public.investor_profiles, public.contact_messages to authenticated;
revoke all on table public.operator_public_profiles from public, anon, authenticated, service_role;
grant select on public.operator_public_profiles to authenticated, service_role;

do $$
declare f text;
begin
  -- Internal.
  foreach f in array array['wording_problem(text)', 'can_see_past_projects(uuid)', 'erase_past_project(uuid)', 'past_project_reported()'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated, service_role';
  end loop;
  -- Server code only.
  execute 'revoke all on function public.project_picture_checked(uuid, integer) from public, anon, authenticated';
  execute 'grant execute on function public.project_picture_checked(uuid, integer) to service_role';
  -- Members and staff.
  foreach f in array array['save_operator_business(text, text, text, integer)', 'operator_public_profiles_rows()', 'save_past_project(uuid, jsonb, boolean)',
    'add_project_picture(uuid, text, integer)', 'remove_project_picture(uuid)', 'operator_past_projects(uuid)', 'open_project_picture(uuid)',
    'delete_project_draft(uuid)', 'report_past_project(uuid, text)', 'save_investor_profile(text, text, text, boolean)',
    'answer_contact_message(uuid, text)', 'listing_review_queue()'] loop
    execute 'revoke all on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
  -- The public form.
  foreach f in array array['contact_form_open()', 'send_contact_message(text, text, text)'] loop
    execute 'revoke all on function public.' || f || ' from public';
    execute 'grant execute on function public.' || f || ' to anon, authenticated';
  end loop;
end;
$$;
