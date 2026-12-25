-- =============================================================================
-- Finding projects and operators: what an investor looks for, explained matches,
-- saved projects, operators and searches, shortlists, private notes and alerts.
--
-- One rule decides every match (listing_fit). The projects page, a saved search,
-- the dashboard and an alert all go through it, so they cannot disagree. A match
-- compares stated facts with stated wishes. It is never a score, a view on risk
-- or a recommendation.
--
-- Nothing here opens discovery to anyone: every read still goes through
-- can_discover(), so both sides must be approved and the feature open to them.
-- What an investor saves, notes, searches or looks at is theirs alone. Operators
-- and staff cannot read it, and an operator is never told they were saved.
-- =============================================================================

-- =============================================================================
-- What an investor looks for
-- =============================================================================
create or replace function public.valid_strengths(p jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select jsonb_typeof(p) = 'object' and not exists (
    select 1 from jsonb_each_text(p) e
     where e.key not in ('regions', 'strategies', 'property_types', 'security', 'months', 'amount', 'borrowing', 'projects')
        or e.value is null or e.value not in ('must', 'prefer', 'flexible'));
$$;

alter table public.investor_preferences
  add column property_types text[] not null default '{}' check (property_types <@ array['Terraced house', 'Semi-detached house', 'Detached house', 'Flats', 'Mixed-use', 'Office building', 'Former mill', 'Land with planning']),
  add column security text[] not null default '{}' check (security <@ array['First legal charge', 'Second legal charge', 'Debenture', 'Personal guarantee']),
  -- Pounds in one project. Private: findable_investors() never returns either.
  add column amount_min integer check (amount_min between 1000 and 100000000),
  add column amount_max integer check (amount_max between 1000 and 100000000),
  -- Most borrowing accepted, as a percentage of the finished value.
  add column borrowing_max integer check (borrowing_max between 1 and 100),
  -- Fewest finished projects the operator has written down (self-reported).
  add column projects_min integer check (projects_min between 1 and 100),
  add column strength jsonb not null default '{}' check (public.valid_strengths(strength)),
  add constraint investor_preferences_amounts check (amount_min is null or amount_max is null or amount_min <= amount_max);

comment on table public.investor_preferences is
  'What an investor looks for. Operators see kinds of project, regions and loan length only, only if findable is on, under a random reference. Amounts and limits are private to the investor.';
-- Amounts: not even server code reads them.
revoke all on table public.investor_preferences from service_role;

-- An alert number is shared by everyone, so the gap between two of a member's own would show how many
-- other people were told something in between, such as how many saved their project.
revoke select on public.notifications from authenticated;
grant select (user_id, kind, target_id, created_at, read_at) on public.notifications to authenticated;

grant insert (property_types, security, amount_min, amount_max, borrowing_max, projects_min, strength),
      update (property_types, security, amount_min, amount_max, borrowing_max, projects_min, strength)
  on public.investor_preferences to authenticated;

-- =============================================================================
-- The same rule for the person asking and for an alert about somebody else
-- =============================================================================
create or replace function public.feature_open_between(p_feature text, p_me uuid, p_other uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select case
    when p_me is null or p_other is null or public.is_suspended(p_other) then false
    else (
      select case
        when me.sandbox and them.sandbox then true
        when me.sandbox or them.sandbox then false
        else coalesce((select s.enabled from public.platform_switches s where s.key = p_feature), false)
      end
      from (select exists (select 1 from public.sandbox_members m where m.user_id = p_me) as sandbox) me,
           (select exists (select 1 from public.sandbox_members m where m.user_id = p_other) as sandbox) them
    )
  end;
$$;

create or replace function public.feature_open_with(p_feature text, p_other uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.feature_open_between(p_feature, auth.uid(), p_other);
$$;

create or replace function public.may_discover(p_investor uuid, p_operator uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_investor is distinct from p_operator
     and public.feature_open_between('listings', p_investor, p_operator)
     and public.member_approved(p_investor, 'investor')
     and public.member_approved(p_operator, 'operator');
$$;

-- =============================================================================
-- When a project was first published, so "new" and "updated" are not confused
-- =============================================================================
alter table public.listings add column first_published_at timestamptz;
update public.listings set first_published_at = published_at where published_at is not null;

create or replace function public.note_first_published()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.published_at is not null then new.first_published_at := coalesce(old.first_published_at, new.published_at); end if;
  return new;
end;
$$;
create trigger listings_first_published before update of status on public.listings
  for each row execute function public.note_first_published();

-- =============================================================================
-- The one matching rule
-- =============================================================================
-- exact: everything asked for is met. partial: every must-have is met and so is at least one thing, but not all.
-- missed: a must-have is not met, or nothing at all is, so it is never called a match. none: nothing was asked for.
create or replace function public.listing_fit(l public.listings, p_user uuid)
returns table (fit text, met text[], unmet text[], operator_projects integer)
language sql stable security definer set search_path = '' as $$
  with n as (select count(*)::integer as done from public.past_projects x where x.operator_id = l.operator_id and x.status = 'added'),
  checks as (
    select v.place, v.key, coalesce(v.ok, false) as ok, coalesce(p.strength ->> v.key, 'prefer') as strength
      from public.investor_preferences p cross join n
      cross join lateral (values
        (1, 'regions',        cardinality(p.regions) > 0,        l.region = any (p.regions)),
        (2, 'strategies',     cardinality(p.strategies) > 0,     l.strategy = any (p.strategies)),
        (3, 'property_types', cardinality(p.property_types) > 0, l.property_type = any (p.property_types)),
        (4, 'months',         p.strength ? 'months',                              l.duration_months between p.months_min and p.months_max),
        (5, 'amount',         p.amount_min is not null or p.amount_max is not null,
                              l.smallest_loan <= coalesce(p.amount_max, l.smallest_loan) and l.funding_sought >= coalesce(p.amount_min, 0)),
        (6, 'security',       cardinality(p.security) > 0,       l.security = any (p.security)),
        (7, 'borrowing',      p.borrowing_max is not null,       l.finished_value > 0 and (l.existing_borrowing + l.funding_sought)::numeric * 100 <= l.finished_value::numeric * p.borrowing_max),
        (8, 'projects',       p.projects_min is not null,        n.done >= p.projects_min)
      ) v(place, key, given, ok)
     where p.user_id = p_user and v.given and coalesce(p.strength ->> v.key, 'prefer') <> 'flexible')
  select case when count(*) = 0 then 'none'
              when bool_or(not c.ok and c.strength = 'must') or not bool_or(c.ok) then 'missed'
              when bool_or(not c.ok) then 'partial' else 'exact' end,
         coalesce(array_agg(c.key order by c.place) filter (where c.ok), '{}'),
         coalesce(array_agg(c.key order by c.place) filter (where not c.ok), '{}'),
         (select done from n)
    from checks c;
$$;

-- =============================================================================
-- What an investor keeps
-- =============================================================================
create table public.saved_items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  listing_id  uuid references public.listings (id) on delete cascade,
  operator_id uuid references public.profiles (id) on delete cascade,
  note        text not null default '' check (char_length(note) <= 2000),
  created_at  timestamptz not null default now(),
  check (num_nonnulls(listing_id, operator_id) = 1),
  unique (user_id, listing_id),
  unique (user_id, operator_id)
);
create index saved_items_listing on public.saved_items (listing_id);
create index saved_items_operator on public.saved_items (operator_id);

create table public.shortlists (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name       text not null check (char_length(btrim(name)) between 1 and 60),
  created_at timestamptz not null default now(),
  unique (user_id, name)
);
create table public.shortlist_items (
  shortlist_id uuid not null references public.shortlists (id) on delete cascade,
  saved_id     uuid not null references public.saved_items (id) on delete cascade,
  added_at     timestamptz not null default now(),
  primary key (shortlist_id, saved_id)
);
create index shortlist_items_saved on public.shortlist_items (saved_id);

create table public.saved_searches (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name       text not null check (char_length(btrim(name)) between 1 and 60),
  filters    jsonb not null,
  alert      boolean not null default true,
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

create table public.recent_views (
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  listing_id uuid not null references public.listings (id) on delete cascade,
  viewed_at  timestamptz not null default now(),
  primary key (user_id, listing_id)
);
create index recent_views_listing on public.recent_views (listing_id);

alter table public.saved_items     enable row level security;
alter table public.shortlists      enable row level security;
alter table public.shortlist_items enable row level security;
alter table public.saved_searches  enable row level security;
alter table public.recent_views    enable row level security;

do $$
declare t text;
begin
  foreach t in array array['saved_items', 'shortlists', 'saved_searches', 'recent_views'] loop
    execute format('create policy %1$s_select_own on public.%1$s for select to authenticated using (user_id = (select auth.uid()) and (select public.strong_session()))', t);
    execute format('create policy %1$s_delete_own on public.%1$s for delete to authenticated using (user_id = (select auth.uid()) and (select public.strong_session()))', t);
  end loop;
end $$;
create policy saved_searches_update_own on public.saved_searches for update to authenticated
  using (user_id = (select auth.uid()) and (select public.strong_session())) with check (user_id = (select auth.uid()));
create policy shortlists_update_own on public.shortlists for update to authenticated
  using (user_id = (select auth.uid()) and (select public.strong_session())) with check (user_id = (select auth.uid()));
-- saved_items and shortlists are themselves limited to the owner, so both ends have to be theirs.
create policy shortlist_items_select_own on public.shortlist_items for select to authenticated
  using (exists (select 1 from public.shortlists s where s.id = shortlist_id));
create policy shortlist_items_insert_own on public.shortlist_items for insert to authenticated
  with check (exists (select 1 from public.shortlists s where s.id = shortlist_id) and exists (select 1 from public.saved_items i where i.id = saved_id));
create policy shortlist_items_delete_own on public.shortlist_items for delete to authenticated
  using (exists (select 1 from public.shortlists s where s.id = shortlist_id));

-- Not even server code reads these: they are the investor's own notes.
revoke all on table public.saved_items, public.shortlists, public.shortlist_items, public.saved_searches, public.recent_views from public, anon, authenticated, service_role;
grant select, delete on public.saved_items, public.shortlists, public.shortlist_items, public.saved_searches, public.recent_views to authenticated;
grant insert (shortlist_id, saved_id) on public.shortlist_items to authenticated;
grant update (name) on public.shortlists to authenticated;
grant update (name, alert) on public.saved_searches to authenticated;

-- =============================================================================
-- Filters: checked once, used by the page, by saved searches and by alerts
-- =============================================================================
create or replace function public.clean_listing_filters(p jsonb)
returns jsonb language plpgsql immutable set search_path = '' as $$
declare
  k text;
  v jsonb;
begin
  if p is null or jsonb_typeof(p) <> 'object' or length(p::text) > 4000 then raise exception 'those filters cannot be used' using errcode = '22023'; end if;
  for k, v in select * from jsonb_each(p) loop
    if k in ('regions', 'strategies', 'property_types', 'security', 'stages', 'exits') then
      if jsonb_typeof(v) <> 'array' or jsonb_array_length(v) not between 1 and 20
         or exists (select 1 from jsonb_array_elements(v) e where jsonb_typeof(e) <> 'string') then
        raise exception 'those filters cannot be used' using errcode = '22023';
      end if;
    elsif k in ('months_min', 'months_max', 'smallest_max', 'funding_min', 'funding_max', 'borrowing_max', 'projects_min') then
      if jsonb_typeof(v) <> 'number' or v::text !~ '^\d{1,9}$' then raise exception 'those filters cannot be used' using errcode = '22023'; end if;
    elsif k = 'q' then
      if jsonb_typeof(v) <> 'string' or char_length(p ->> k) > 80 then raise exception 'those filters cannot be used' using errcode = '22023'; end if;
    elsif k in ('matching', 'saved') then
      if v <> 'true'::jsonb then raise exception 'those filters cannot be used' using errcode = '22023'; end if;
    else
      raise exception 'those filters cannot be used' using errcode = '22023';
    end if;
  end loop;
  return p;
end;
$$;

create or replace function public.listing_in_filters(l public.listings, f jsonb, p_user uuid, p_fit text, p_projects integer)
returns boolean language sql stable security definer set search_path = '' as $$
  select (not f ? 'regions' or f -> 'regions' ? l.region)
     and (not f ? 'strategies' or f -> 'strategies' ? l.strategy)
     and (not f ? 'property_types' or f -> 'property_types' ? l.property_type)
     and (not f ? 'security' or f -> 'security' ? l.security)
     and (not f ? 'stages' or f -> 'stages' ? l.stage)
     and (not f ? 'exits' or f -> 'exits' ? l.exit_route)
     and l.duration_months >= coalesce((f ->> 'months_min')::integer, 0)
     and l.duration_months <= coalesce((f ->> 'months_max')::integer, l.duration_months)
     and l.smallest_loan <= coalesce((f ->> 'smallest_max')::integer, l.smallest_loan)
     and l.funding_sought >= coalesce((f ->> 'funding_min')::integer, 0)
     and l.funding_sought <= coalesce((f ->> 'funding_max')::integer, l.funding_sought)
     and (not f ? 'borrowing_max' or (l.finished_value > 0 and (l.existing_borrowing + l.funding_sought)::numeric * 100 <= l.finished_value::numeric * (f ->> 'borrowing_max')::integer))
     and p_projects >= coalesce((f ->> 'projects_min')::integer, 0)
     and (not f ? 'matching' or p_fit in ('exact', 'partial'))
     and (not f ? 'saved' or exists (select 1 from public.saved_items s where s.user_id = p_user and s.listing_id = l.id))
     and (btrim(coalesce(f ->> 'q', '')) = '' or position(lower(btrim(f ->> 'q')) in lower(concat_ws(' ', l.title, l.town, l.region, l.strategy, l.property_type,
           (select p.full_name from public.profiles p where p.id = l.operator_id),
           (select c.name from public.companies c where c.owner_id = l.operator_id order by c.checked_at desc limit 1)))) > 0);
$$;

-- =============================================================================
-- Saving
-- =============================================================================
-- Saving something, or changing the note on it. The same answer whether a thing is hidden or never existed.
create or replace function public.save_item(p_kind text, p_target uuid, p_note text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  found_id uuid;
  words text := btrim(coalesce(p_note, ''));
begin
  if not public.strong_session() or not public.has_role('investor') then raise exception 'investors only' using errcode = '42501'; end if;
  if char_length(words) > 2000 then raise exception 'use 2,000 characters or fewer' using errcode = '22023'; end if;
  select s.id into found_id from public.saved_items s where s.user_id = me and case p_kind when 'project' then s.listing_id = p_target when 'operator' then s.operator_id = p_target end;
  if found_id is not null then
    if p_note is not null then update public.saved_items set note = words where id = found_id; end if;
    return found_id;
  end if;
  if p_kind = 'project' and exists (select 1 from public.listings l where l.id = p_target and l.status = 'published' and l.operator_id <> me and public.can_discover(l.operator_id))
     or p_kind = 'operator' and p_target <> me and public.can_discover(p_target) then
    if (select count(*) from public.saved_items s where s.user_id = me) >= 500 then raise exception 'you can save up to 500 projects and operators' using errcode = '54000'; end if;
    insert into public.saved_items (user_id, listing_id, operator_id, note)
    values (me, case when p_kind = 'project' then p_target end, case when p_kind = 'operator' then p_target end, words) returning id into found_id;
    return found_id;
  end if;
  raise exception 'this is not available to you' using errcode = 'P0002';
end;
$$;

create or replace function public.create_shortlist(p_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); made uuid;
begin
  if not public.strong_session() or not public.has_role('investor') then raise exception 'investors only' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p_name, ''))) not between 1 and 60 then raise exception 'give it a name of 1 to 60 characters' using errcode = '22023'; end if;
  if (select count(*) from public.shortlists s where s.user_id = me) >= 20 then raise exception 'you can have up to 20 shortlists' using errcode = '54000'; end if;
  if exists (select 1 from public.shortlists s where s.user_id = me and s.name = btrim(p_name)) then raise exception 'you already use that name' using errcode = '22023'; end if;
  insert into public.shortlists (user_id, name) values (me, btrim(p_name)) returning id into made;
  return made;
end;
$$;

create or replace function public.save_search(p_name text, p_filters jsonb, p_alert boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); made uuid;
begin
  if not public.strong_session() or not public.has_role('investor') then raise exception 'investors only' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p_name, ''))) not between 1 and 60 then raise exception 'give it a name of 1 to 60 characters' using errcode = '22023'; end if;
  if (select count(*) from public.saved_searches s where s.user_id = me) >= 20 then raise exception 'you can have up to 20 saved searches' using errcode = '54000'; end if;
  if exists (select 1 from public.saved_searches s where s.user_id = me and s.name = btrim(p_name)) then raise exception 'you already use that name' using errcode = '22023'; end if;
  insert into public.saved_searches (user_id, name, filters, alert) values (me, btrim(p_name), public.clean_listing_filters(p_filters), coalesce(p_alert, false)) returning id into made;
  return made;
end;
$$;

-- The last 20 projects opened. drop_unconfirmed(), run each night, removes any older than 90 days.
create or replace function public.note_view(p_listing_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if not public.strong_session() or not public.has_role('investor') then raise exception 'investors only' using errcode = '42501'; end if;
  if not exists (select 1 from public.listings l where l.id = p_listing_id and l.status = 'published' and public.can_discover(l.operator_id)) then return; end if;
  insert into public.recent_views (user_id, listing_id) values (me, p_listing_id) on conflict (user_id, listing_id) do update set viewed_at = now();
  delete from public.recent_views v where v.user_id = me
     and v.listing_id not in (select x.listing_id from public.recent_views x where x.user_id = me order by x.viewed_at desc limit 20);
end;
$$;

-- =============================================================================
-- Reading: projects and operators
-- =============================================================================
create or replace function public.search_listings(p_filters jsonb default '{}', p_sort text default 'newest', p_page integer default 1, p_ids uuid[] default null)
returns table (id uuid, operator_id uuid, operator_name text, company_name text, title text, summary text, strategy text, property_type text, stage text, town text, region text,
  purchase_price integer, works_budget integer, other_costs integer, finished_value integer, operator_contribution integer, existing_borrowing integer, funding_sought integer,
  smallest_loan integer, duration_months integer, security text, exit_route text, refinance_ltv numeric, published_at timestamptz, first_published_at timestamptz,
  fit text, met text[], unmet text[], operator_projects integer, saved_id uuid, total bigint)
language plpgsql stable security definer set search_path = '' as $$
declare
  f jsonb := public.clean_listing_filters(coalesce(p_filters, '{}'));
  me uuid := auth.uid();
begin
  if not public.strong_session() or not public.has_role('investor') then return; end if;
  if p_sort is null or p_sort not in ('newest', 'match', 'funding_low', 'funding_high', 'shortest', 'borrowing_low') then raise exception 'that order cannot be used' using errcode = '22023'; end if;
  return query
    select l.id, l.operator_id, p.full_name, c.name, l.title, l.summary, l.strategy, l.property_type, l.stage, l.town, l.region,
           l.purchase_price, l.works_budget, l.other_costs, l.finished_value, l.operator_contribution, l.existing_borrowing, l.funding_sought,
           l.smallest_loan, l.duration_months, l.security, l.exit_route, l.refinance_ltv, l.published_at, l.first_published_at,
           m.fit, m.met, m.unmet, m.operator_projects, s.id, count(*) over ()
      from public.listings l
      join public.profiles p on p.id = l.operator_id
      left join lateral (select x.name from public.companies x where x.owner_id = l.operator_id order by x.checked_at desc limit 1) c on true
      cross join lateral public.listing_fit(l, me) m
      left join public.saved_items s on s.user_id = me and s.listing_id = l.id
     where l.status = 'published' and l.operator_id <> me and (p_ids is null or l.id = any (p_ids))
       and public.can_discover(l.operator_id)
       and public.listing_in_filters(l, f, me, m.fit, m.operator_projects)
     order by case when p_sort = 'match' then array_position(array['exact', 'partial', 'none', 'missed'], m.fit) end,
              case p_sort when 'funding_low' then l.funding_sought when 'funding_high' then -l.funding_sought when 'shortest' then l.duration_months end,
              case when p_sort = 'borrowing_low' then (l.existing_borrowing + l.funding_sought)::numeric / nullif(l.finished_value, 0) end,
              l.published_at desc, l.id
     limit case when p_ids is null then 12 else 100 end offset case when p_ids is null then 12 * (greatest(1, least(coalesce(p_page, 1), 1000)) - 1) else 0 end;
end;
$$;

-- Approved operators this investor may discover. Counts are the operator's own past projects, so always self-reported.
create or replace function public.search_operators(p_q text default null, p_regions text[] default null, p_strategies text[] default null, p_sort text default 'name', p_page integer default 1, p_ids uuid[] default null)
returns table (id uuid, full_name text, location text, company_name text, regions text[], strategies text[], open_projects integer, past_projects integer, saved_id uuid, total bigint)
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid(); q text := lower(btrim(coalesce(p_q, '')));
begin
  if not public.strong_session() or not public.has_role('investor') then return; end if;
  if p_sort is null or p_sort not in ('name', 'open', 'past') then raise exception 'that order cannot be used' using errcode = '22023'; end if;
  return query
    with o as (
      select p.id, p.full_name, p.location, (select x.name from public.companies x where x.owner_id = p.id order by x.checked_at desc limit 1) as company_name
        from public.profiles p join public.member_roles r on r.user_id = p.id and r.role = 'operator'
       where p.id <> me and (p_ids is null or p.id = any (p_ids)) and public.can_discover(p.id)),
    work as (
      select o.id as owner, l.region, l.strategy, 1 as live, 0 as past from o join public.listings l on l.operator_id = o.id and l.status = 'published'
      union all
      select o.id, x.region, x.strategy, 0, 1 from o join public.past_projects x on x.operator_id = o.id and x.status = 'added'),
    facts as (
      select o.*, coalesce(array_agg(distinct w.region) filter (where w.region is not null), '{}') as rs, coalesce(array_agg(distinct w.strategy) filter (where w.strategy is not null), '{}') as ss,
             coalesce(sum(w.live), 0)::integer as n_live, coalesce(sum(w.past), 0)::integer as n_past
        from o left join work w on w.owner = o.id group by o.id, o.full_name, o.location, o.company_name)
    select x.id, x.full_name, x.location, x.company_name, x.rs, x.ss, x.n_live, x.n_past, s.id, count(*) over ()
      from facts x left join public.saved_items s on s.user_id = me and s.operator_id = x.id
     where (p_regions is null or cardinality(p_regions) = 0 or x.rs && p_regions)
       and (p_strategies is null or cardinality(p_strategies) = 0 or x.ss && p_strategies)
       and (q = '' or position(q in lower(concat_ws(' ', x.full_name, x.company_name, x.location))) > 0)
     order by case p_sort when 'open' then -x.n_live when 'past' then -x.n_past end, x.full_name, x.id
     limit case when p_ids is null then 12 else 100 end offset case when p_ids is null then 12 * (greatest(1, least(coalesce(p_page, 1), 1000)) - 1) else 0 end;
end;
$$;

-- =============================================================================
-- Alerts. At most one for each investor and project, about the closest thing to it.
-- =============================================================================
create or replace function public.alert_about_listing()
returns trigger language plpgsql security definer set search_path = '' as $$
declare a record;
begin
  if new.status <> 'published' or old.status = 'published' then return null; end if;
  for a in
    select distinct on (x.user_id) x.user_id, x.kind, x.target from (
      select s.user_id, 1 as place, 'new_details_saved' as kind, new.id as target from public.saved_items s where s.listing_id = new.id and old.first_published_at is not null
      union all
      select s.user_id, 2, 'new_from_saved', new.id from public.saved_items s where s.operator_id = new.operator_id and old.first_published_at is null
      union all
      select s.user_id, 3, 'new_in_search', s.id from public.saved_searches s cross join lateral public.listing_fit(new, s.user_id) m
       where s.alert and old.first_published_at is null and public.listing_in_filters(new, s.filters, s.user_id, m.fit, m.operator_projects)
      union all
      select p.user_id, 4, 'new_match', new.id from public.investor_preferences p cross join lateral public.listing_fit(new, p.user_id) m
       where old.first_published_at is null and m.fit in ('exact', 'partial')
    ) x order by x.user_id, x.place, x.target
  loop
    if public.may_discover(a.user_id, new.operator_id) then perform public.notify_member(a.user_id, a.kind, a.target); end if;
  end loop;
  return null;
end;
$$;
create trigger listings_alert after update of status on public.listings for each row execute function public.alert_about_listing();

-- =============================================================================
-- The member's copy of their data, and closing an account
-- =============================================================================
do $$
declare
  src text;
  anchor text;
begin
  src := pg_get_functiondef('public.export_my_data()'::regprocedure);
  anchor := $a$    'investor_preferences', (select to_jsonb(i) - 'user_id' from public.investor_preferences i where i.user_id = me),
$a$;
  if (length(src) - length(replace(src, anchor, ''))) / length(anchor) <> 1 then raise exception 'export_my_data() has changed'; end if;
  execute replace(src, anchor, anchor || $b$    -- The name of a saved project or operator is included only while the member may still see it.
    'saved_projects_and_operators', (select coalesce(jsonb_agg(jsonb_build_object('kind', case when s.listing_id is null then 'operator' else 'project' end,
        'name', case when s.listing_id is null then (select p.full_name from public.profiles p where p.id = s.operator_id and public.can_discover(p.id))
                     else (select l.title from public.listings l where l.id = s.listing_id and l.status = 'published' and public.can_discover(l.operator_id)) end,
        'your_note', s.note, 'saved_at', s.created_at,
        'shortlists', (select coalesce(jsonb_agg(h.name order by h.name), '[]') from public.shortlist_items x join public.shortlists h on h.id = x.shortlist_id where x.saved_id = s.id)) order by s.created_at), '[]')
      from public.saved_items s where s.user_id = me),
    'shortlists', (select coalesce(jsonb_agg(jsonb_build_object('name', h.name, 'made_at', h.created_at) order by h.created_at), '[]') from public.shortlists h where h.user_id = me),
    'saved_searches', (select coalesce(jsonb_agg(to_jsonb(s) - array['id', 'user_id'] order by s.created_at), '[]') from public.saved_searches s where s.user_id = me),
    'recently_viewed', (select coalesce(jsonb_agg(jsonb_build_object('name', case when l.status = 'published' and public.can_discover(l.operator_id) then l.title end, 'viewed_at', v.viewed_at) order by v.viewed_at), '[]')
      from public.recent_views v join public.listings l on l.id = v.listing_id where v.user_id = me),
$b$);

  src := pg_get_functiondef('public.drop_unconfirmed()'::regprocedure);
  anchor := E'\nbegin\n';
  if (length(src) - length(replace(src, anchor, ''))) / length(anchor) <> 1 then raise exception 'drop_unconfirmed() has changed'; end if;
  execute replace(src, anchor, anchor || E'  delete from public.recent_views where viewed_at < now() - interval ''90 days'';\n');

  src := pg_get_functiondef('public.close_account(uuid)'::regprocedure);
  anchor := $a$  delete from public.investor_preferences where user_id = p_user;
$a$;
  if (length(src) - length(replace(src, anchor, ''))) / length(anchor) <> 1 then raise exception 'close_account() has changed'; end if;
  execute replace(src, anchor, anchor || $b$  delete from public.shortlists where user_id = p_user; -- what is on them goes with it
  delete from public.saved_items where user_id = p_user or operator_id = p_user;
  delete from public.saved_searches where user_id = p_user;
  delete from public.recent_views where user_id = p_user;
$b$);
end $$;

-- =============================================================================
-- Privileges
-- =============================================================================
do $$
declare f text;
begin
  foreach f in array array['save_item(text, uuid, text)', 'create_shortlist(text)', 'save_search(text, jsonb, boolean)', 'note_view(uuid)',
    'search_listings(jsonb, text, integer, uuid[])', 'search_operators(text, text[], text[], text, integer, uuid[])'] loop
    execute format('revoke all on function public.%s from public, anon, service_role', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  -- Inside the database only: each of these answers about somebody else.
  foreach f in array array['feature_open_between(text, uuid, uuid)', 'may_discover(uuid, uuid)', 'listing_fit(public.listings, uuid)', 'note_first_published()', 'alert_about_listing()',
    'listing_in_filters(public.listings, jsonb, uuid, text, integer)', 'clean_listing_filters(jsonb)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated, service_role', f);
  end loop;
end $$;
revoke all on function public.valid_strengths(jsonb) from public, anon;
grant execute on function public.valid_strengths(jsonb) to authenticated;
