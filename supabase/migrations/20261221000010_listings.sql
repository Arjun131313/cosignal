-- =============================================================================
-- Private beta, part 1: real development listings, staff checks before
-- publishing, in-app notifications, and the switches that keep the live
-- marketplace OFF.
--
-- Why switches: showing a borrowing need to investors may be a financial
-- promotion, and introducing the two sides may be a regulated activity. Until
-- the written legal assessment, no real member may see another member's
-- listing. The database enforces that, not just the pages:
--
--   * platform_switches holds one on/off row per feature. All start OFF. Only
--     server code (service_role) can change one; no member or staff login can.
--   * sandbox_members marks logins used with FICTIONAL people for testing.
--     Two sandbox members can use the whole journey together while it is off
--     for everyone else. A sandbox member and a real member never see each
--     other, whether the switch is on or off.
--
-- Listings:
--   * An operator (with two-step sign-in) writes a draft. Drafts are private,
--     even from staff.
--   * Sending it for checks needs a company already checked on Companies
--     House. The figures as sent are kept permanently in listing_events.
--   * Staff check it before it is published. That is not an assessment of the
--     project or its risk.
--   * A listing cannot be edited while it is being checked or is published.
--     Taking it down to edit means it must be checked again.
--   * Funding sought is always worked out from the costs, never typed.
--   * No interest rate or return is stored, and wording that promises one is
--     refused.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Switches and sandbox logins
-- -----------------------------------------------------------------------------
create table public.platform_switches (
  key        text primary key check (key in ('listings', 'introductions')),
  enabled    boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into public.platform_switches (key) values ('listings'), ('introductions');

comment on table public.platform_switches is
  'On/off switches for features that wait for the written legal assessment. All start off. Changed only by server code (service_role).';

create table public.sandbox_members (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

comment on table public.sandbox_members is
  'Logins used with fictional people for testing. They can use switched-off features with each other only. Written only by server code (service_role).';

create or replace function public.has_aal2()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((auth.jwt() ->> 'aal') = 'aal2', false);
$$;

-- Has this session done everything sign-in asks of this member? Operators, and
-- anyone who has switched on two-step sign-in, need the second step (AAL2);
-- a password-only session of theirs gets nothing, even straight from the API.
create or replace function public.strong_session()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null and (
    public.has_aal2()
    or not (public.has_role('operator')
            or exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified'))
  );
$$;

-- Audit entries written by our own database functions. Members cannot call it,
-- so an entry made this way can be trusted.
create or replace function public.write_audit(p_action text, p_target text, p_reason text)
returns bigint
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_log (actor_id, action, target, reason)
  values (auth.uid(), p_action, p_target, p_reason)
  returning id;
$$;
revoke all on function public.write_audit(text, text, text) from public, anon, authenticated, service_role;

-- May the signed-in member use this feature with that other member?
create or replace function public.feature_open_with(p_feature text, p_other uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when auth.uid() is null or p_other is null then false
    else (
      select case
        when me.sandbox and them.sandbox then true
        when me.sandbox or them.sandbox then false
        else coalesce((select s.enabled from public.platform_switches s where s.key = p_feature), false)
      end
      from (select exists (select 1 from public.sandbox_members m where m.user_id = auth.uid()) as sandbox) me,
           (select exists (select 1 from public.sandbox_members m where m.user_id = p_other) as sandbox) them
    )
  end;
$$;

-- For the pages: is the feature available to me at all, and am I a test login?
create or replace function public.my_feature_access()
returns table (listings boolean, introductions boolean, sandbox boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select public.feature_open_with('listings', auth.uid()),
         public.feature_open_with('introductions', auth.uid()),
         exists (select 1 from public.sandbox_members m where m.user_id = auth.uid())
  where public.strong_session();
$$;

-- -----------------------------------------------------------------------------
-- notifications: in-app only. Holds what kind of thing happened and which
-- record to open, never names, amounts or message text, so a later email can
-- say "sign in to read it" without leaking anything.
-- -----------------------------------------------------------------------------
create table public.notifications (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  kind       text not null check (kind ~ '^[a-z_]{3,40}$'),
  target_id  uuid,
  created_at timestamptz not null default now(),
  read_at    timestamptz
);
create index notifications_user_idx on public.notifications (user_id, id desc);

comment on table public.notifications is
  'In-app notifications: the kind and the record to open only. No names, amounts or message text.';

create or replace function public.notify_member(p_user uuid, p_kind text, p_target uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (user_id, kind, target_id) values (p_user, p_kind, p_target);
$$;

create or replace function public.mark_notifications_read()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.notifications set read_at = now() where user_id = auth.uid() and read_at is null and public.strong_session();
$$;

-- -----------------------------------------------------------------------------
-- listings
-- -----------------------------------------------------------------------------
create table public.listings (
  id                    uuid primary key default gen_random_uuid(),
  operator_id           uuid default auth.uid() references public.profiles (id) on delete set null,
  status                text not null default 'draft'
                        check (status in ('draft', 'in_review', 'changes_requested', 'published', 'closed')),
  title                 text not null default '' check (char_length(title) <= 120),
  summary               text not null default '' check (char_length(summary) <= 2000),
  strategy              text check (strategy in ('HMO', 'BRRR', 'Refurbishment', 'Commercial conversion', 'New build', 'Buy-to-let')),
  property_type         text check (property_type in ('Terraced house', 'Semi-detached house', 'Detached house', 'Flats', 'Mixed-use', 'Office building', 'Former mill', 'Land with planning')),
  stage                 text not null default 'Acquisition' check (stage in ('Acquisition', 'Planning', 'Construction', 'Refurbishment', 'Refinance', 'Completed')),
  town                  text not null default '' check (char_length(town) <= 80),
  region                text check (region in ('London', 'South East', 'South West', 'East of England', 'East Midlands', 'West Midlands', 'North West', 'North East', 'Yorkshire and the Humber', 'Wales', 'Scotland')),
  purchase_price        integer not null default 0 check (purchase_price between 0 and 100000000),
  works_budget          integer not null default 0 check (works_budget between 0 and 100000000),
  other_costs           integer not null default 0 check (other_costs between 0 and 100000000),
  finished_value        integer not null default 0 check (finished_value between 0 and 500000000),
  operator_contribution integer not null default 0 check (operator_contribution between 0 and 100000000),
  existing_borrowing    integer not null default 0 check (existing_borrowing between 0 and 100000000),
  funding_sought        integer generated always as
                        (greatest(0, purchase_price + works_budget + other_costs - operator_contribution - existing_borrowing)) stored,
  smallest_loan         integer not null default 10000 check (smallest_loan between 0 and 100000000),
  duration_months       integer not null default 12 check (duration_months between 0 and 120),
  security              text not null default 'First legal charge' check (security in ('First legal charge', 'Second legal charge', 'Debenture', 'Personal guarantee')),
  exit_route            text not null default 'Refinance' check (exit_route in ('Refinance', 'Sale')),
  refinance_ltv         numeric(3, 2) not null default 0.75 check (refinance_ltv between 0 and 1),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  published_at          timestamptz
);
create index listings_operator_idx on public.listings (operator_id);
create index listings_status_idx on public.listings (status);

comment on table public.listings is
  'An operator''s development. Every figure is self-reported. Operators edit drafts; status changes only through functions. Never holds an interest rate or return.';

create trigger listings_set_updated_at before update on public.listings
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- listing_events: permanent history, with the figures exactly as sent
-- -----------------------------------------------------------------------------
create table public.listing_events (
  id         bigint generated always as identity primary key,
  listing_id uuid not null references public.listings (id),
  kind       text not null check (kind in ('submitted', 'recalled', 'published', 'changes_requested', 'taken_down', 'closed', 'removed_by_staff')),
  reason     text check (reason is null or char_length(reason) <= 1000),
  as_sent    jsonb,
  created_at timestamptz not null default now()
);
create index listing_events_listing_idx on public.listing_events (listing_id, id);

comment on table public.listing_events is
  'Append-only history of a listing. A submission keeps the title and figures exactly as sent, not the free-text description. Holds no member id: who acted is in audit_log.';

create trigger listing_events_no_update_delete before update or delete on public.listing_events
  for each row execute function public.append_only_block_changes();
create trigger listing_events_no_truncate before truncate on public.listing_events
  for each statement execute function public.append_only_block_changes();

-- -----------------------------------------------------------------------------
-- What stops a listing being sent. Null means nothing. The same rules, with
-- friendlier wording per field, live in src/lib/marketplace/listing-draft.ts.
-- -----------------------------------------------------------------------------
create or replace function public.listing_problem(l public.listings)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  words constant text := '([0-9]\s*%|\mper cent\M|\mpercent\M|\mreturns?\M|\myields?\M|\minterest\M|\mguarantee[ds]?\M|\mrisk[- ]free\M|\msafe\M|\mpassive income\M|\mroi\M|\mearn(s|ings)?\M|\mprofits?\M|\mp\.a\.|\mprotected\M)';
begin
  if char_length(btrim(l.title)) < 3 then return 'give the listing a title'; end if;
  if (l.title || ' ' || l.summary) ~* words then
    return 'listings cannot mention rates, returns or guarantees: terms are agreed privately';
  end if;
  if l.strategy is null or l.property_type is null or l.region is null or btrim(l.town) = '' then
    return 'choose a strategy, property type, town and region';
  end if;
  if l.purchase_price <= 0 or l.finished_value <= 0 then return 'enter the purchase price and expected finished value'; end if;
  if l.finished_value < l.purchase_price + l.works_budget + l.other_costs then return 'the finished value is below the total cost'; end if;
  if l.funding_sought <= 0 then return 'your own money and existing borrowing already cover the costs'; end if;
  if l.smallest_loan < 10000 or l.smallest_loan > l.funding_sought then return 'the smallest loan must be from £10,000 up to the funding sought'; end if;
  if l.duration_months not between 3 and 36 then return 'loan length must be between 3 and 36 months'; end if;
  if l.exit_route = 'Refinance' and l.refinance_ltv not between 0.5 and 0.8 then return 'refinance loan to value must be between 50% and 80%'; end if;
  return null;
end;
$$;

-- SECURITY DEFINER so the delete policy on listings can ask without the two
-- tables' policies calling each other.
create or replace function public.listing_was_sent(p_listing_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_aal2() and exists (select 1 from public.listing_events e where e.listing_id = p_listing_id);
$$;

-- Operator: send for checks, call back, take down to edit, or close for good.
create or replace function public.change_listing(p_listing_id uuid, p_action text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  l public.listings%rowtype;
  problem text;
begin
  if me is null then raise exception 'sign in required' using errcode = '42501'; end if;
  select * into l from public.listings where id = p_listing_id and operator_id = me for update;
  if not found then raise exception 'not your listing' using errcode = '42501'; end if;
  if not public.has_aal2() then
    raise exception 'operators need two-step sign-in for this' using errcode = '42501';
  end if;

  if p_action = 'submit' and l.status in ('draft', 'changes_requested') then
    if not exists (select 1 from public.companies c where c.owner_id = me) then
      raise exception 'check your company on Companies House first' using errcode = '22023';
    end if;
    problem := public.listing_problem(l);
    if problem is not null then raise exception '%', problem using errcode = '22023'; end if;
    update public.listings set status = 'in_review' where id = l.id;
    insert into public.listing_events (listing_id, kind, as_sent)
    values (l.id, 'submitted', to_jsonb(l) - array['summary', 'status', 'operator_id', 'created_at', 'updated_at', 'published_at']);
  elsif p_action = 'recall' and l.status = 'in_review' then
    update public.listings set status = 'draft' where id = l.id;
    insert into public.listing_events (listing_id, kind) values (l.id, 'recalled');
  elsif p_action = 'take_down' and l.status = 'published' then
    update public.listings set status = 'draft', published_at = null where id = l.id;
    insert into public.listing_events (listing_id, kind) values (l.id, 'taken_down');
  elsif p_action = 'close' and l.status = 'published' then
    update public.listings set status = 'closed' where id = l.id;
    insert into public.listing_events (listing_id, kind) values (l.id, 'closed');
  else
    raise exception 'that cannot be done while the listing is %', replace(l.status, '_', ' ') using errcode = '22023';
  end if;
  perform public.write_audit('listing.' || p_action, 'listing:' || l.id, null);
end;
$$;

-- Staff: publish after checking, or send back with a reason the operator sees.
create or replace function public.review_listing(p_listing_id uuid, p_outcome text, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  l public.listings%rowtype;
  reason text := btrim(coalesce(p_reason, ''));
begin
  if not public.is_staff_aal2() then
    raise exception 'staff with two-step sign-in only' using errcode = '42501';
  end if;
  if p_outcome is null or p_outcome not in ('published', 'changes_requested') then
    raise exception 'choose publish or send back' using errcode = '22023';
  end if;
  if char_length(reason) not between 5 and 1000 then
    raise exception 'give a reason of 5 to 1,000 characters' using errcode = '22023';
  end if;
  select * into l from public.listings where id = p_listing_id for update;
  if not found or l.status <> 'in_review' then
    raise exception 'this listing is not waiting for checks' using errcode = '22023';
  end if;
  update public.listings
     set status = p_outcome, published_at = case when p_outcome = 'published' then now() end
   where id = l.id;
  insert into public.listing_events (listing_id, kind, reason) values (l.id, p_outcome, reason);
  perform public.notify_member(l.operator_id, 'listing_' || p_outcome, l.id);
  perform public.write_audit('listing.' || p_outcome, 'listing:' || l.id, reason);
end;
$$;

-- Staff queue: listings waiting, with the company facts staff compare against.
create or replace function public.listing_review_queue()
returns table (listing public.listings, operator_name text, company_name text, company_number text,
               company_status text, has_insolvency_history boolean, accounts_overdue boolean,
               director_match boolean, sandbox boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select l, p.full_name, c.name, c.company_number, c.status, c.has_insolvency_history, c.accounts_overdue,
         exists (select 1 from public.company_officers o where o.company_id = c.id and o.matches_owner and o.resigned_on is null),
         exists (select 1 from public.sandbox_members s where s.user_id = l.operator_id)
  from public.listings l
  join public.profiles p on p.id = l.operator_id
  left join lateral (select * from public.companies x where x.owner_id = l.operator_id order by x.checked_at desc limit 1) c on true
  where l.status = 'in_review' and public.is_staff_aal2()
  order by l.updated_at;
$$;

-- What an investor sees. The only way another member can read a listing.
create or replace function public.live_listings()
returns table (id uuid, operator_id uuid, operator_name text, company_name text, title text, summary text,
               strategy text, property_type text, stage text, town text, region text,
               purchase_price integer, works_budget integer, other_costs integer, finished_value integer,
               operator_contribution integer, existing_borrowing integer, funding_sought integer,
               smallest_loan integer, duration_months integer, security text, exit_route text,
               refinance_ltv numeric, published_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select l.id, l.operator_id, p.full_name, c.name, l.title, l.summary, l.strategy, l.property_type, l.stage,
         l.town, l.region, l.purchase_price, l.works_budget, l.other_costs, l.finished_value,
         l.operator_contribution, l.existing_borrowing, l.funding_sought, l.smallest_loan,
         l.duration_months, l.security, l.exit_route, l.refinance_ltv, l.published_at
  from public.listings l
  join public.profiles p on p.id = l.operator_id
  left join lateral (select x.name from public.companies x where x.owner_id = l.operator_id order by x.checked_at desc limit 1) c on true
  where l.status = 'published'
    and l.operator_id <> auth.uid()
    and public.has_role('investor')
    and public.strong_session()
    and public.feature_open_with('listings', l.operator_id)
  order by l.published_at desc;
$$;

-- -----------------------------------------------------------------------------
-- Reports: any member can report something they can see; staff answer it and
-- can take a listing down. The person reported is never told who reported.
-- -----------------------------------------------------------------------------
create table public.content_reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles (id) on delete set null,
  target_type text not null check (target_type in ('listing', 'introduction', 'message', 'review', 'update')),
  target_id   text not null check (char_length(target_id) between 1 and 64),
  reason      text not null check (char_length(reason) between 5 and 1000),
  -- Only for private messages: the words the reporter chose to show staff.
  quoted      text check (quoted is null or char_length(quoted) <= 2000),
  status      text not null default 'open' check (status in ('open', 'removed', 'no_action')),
  staff_note  text check (staff_note is null or char_length(staff_note) <= 1000),
  created_at  timestamptz not null default now(),
  decided_at  timestamptz
);
create index content_reports_open_idx on public.content_reports (created_at) where status = 'open';
create unique index content_reports_one_open_each on public.content_reports (reporter_id, target_type, target_id) where status = 'open';

comment on table public.content_reports is
  'Something a member reported to staff. Read by staff only; the person reported never sees who reported.';

create or replace function public.report_listing(p_listing_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  reason text := btrim(coalesce(p_reason, ''));
begin
  if not public.strong_session() then raise exception 'sign in required' using errcode = '42501'; end if;
  if char_length(reason) not between 5 and 1000 then
    raise exception 'say what is wrong in 5 to 1,000 characters' using errcode = '22023';
  end if;
  if not exists (select 1 from public.live_listings() l where l.id = p_listing_id) then
    raise exception 'listing not found' using errcode = 'P0002';
  end if;
  insert into public.content_reports (reporter_id, target_type, target_id, reason)
  values (auth.uid(), 'listing', p_listing_id::text, reason)
  on conflict do nothing;
  perform public.write_audit('report.made', 'listing:' || p_listing_id, null);
end;
$$;

-- Staff answer a report. "removed" takes a listing down straight away.
create or replace function public.decide_report(p_report_id uuid, p_outcome text, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.content_reports%rowtype;
  l public.listings%rowtype;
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
  end if;
  update public.content_reports set status = p_outcome, staff_note = note, decided_at = now() where id = r.id;
  if r.reporter_id is not null then perform public.notify_member(r.reporter_id, 'report_answered', null); end if;
  perform public.write_audit('report.' || p_outcome, 'report:' || r.id, note);
end;
$$;

-- =============================================================================
-- Row level security and privileges
-- =============================================================================
alter table public.platform_switches enable row level security;
alter table public.sandbox_members   enable row level security;
alter table public.notifications     enable row level security;
alter table public.listings          enable row level security;
alter table public.listing_events    enable row level security;

alter table public.content_reports   enable row level security;

create policy content_reports_select_staff on public.content_reports
  for select to authenticated using ((select public.is_staff_aal2()));

create policy notifications_select_own on public.notifications
  for select to authenticated using (user_id = (select auth.uid()) and (select public.strong_session()));

create policy listings_select_own on public.listings
  for select to authenticated using (operator_id = (select auth.uid()) and (select public.has_aal2()));
-- Staff see a listing once it has been sent, never a private draft.
create policy listings_select_staff on public.listings
  for select to authenticated
  using (status <> 'draft' and (select public.is_staff_aal2()));
create policy listings_insert_own on public.listings
  for insert to authenticated
  with check (operator_id = (select auth.uid()) and status = 'draft'
              and (select public.has_role('operator')) and (select public.has_aal2()));
create policy listings_update_own on public.listings
  for update to authenticated
  using (operator_id = (select auth.uid()) and status in ('draft', 'changes_requested') and (select public.has_aal2()))
  with check (operator_id = (select auth.uid()) and status in ('draft', 'changes_requested') and (select public.has_aal2()));

-- A draft that was never sent can be deleted by its operator.
create policy listings_delete_unsent on public.listings
  for delete to authenticated
  using (operator_id = (select auth.uid()) and status = 'draft' and (select public.has_aal2())
         and not public.listing_was_sent(id));

create policy listing_events_select on public.listing_events
  for select to authenticated
  using (exists (select 1 from public.listings l where l.id = listing_id));

revoke all on table public.platform_switches, public.sandbox_members, public.notifications,
  public.listings, public.listing_events, public.content_reports from public, anon, authenticated;

grant select on public.notifications, public.listings, public.listing_events, public.content_reports to authenticated;
grant delete on public.listings to authenticated;
grant insert (title, summary, strategy, property_type, stage, town, region, purchase_price, works_budget, other_costs,
              finished_value, operator_contribution, existing_borrowing, smallest_loan, duration_months, security,
              exit_route, refinance_ltv),
      update (title, summary, strategy, property_type, stage, town, region, purchase_price, works_budget, other_costs,
              finished_value, operator_contribution, existing_borrowing, smallest_loan, duration_months, security,
              exit_route, refinance_ltv)
  on public.listings to authenticated;

revoke insert, update, delete, truncate on public.listing_events, public.listings, public.notifications from service_role;

revoke all on function public.has_aal2()                          from public, anon;
revoke all on function public.strong_session()                    from public, anon;
revoke all on function public.feature_open_with(text, uuid)       from public, anon, authenticated;
revoke all on function public.my_feature_access()                 from public, anon;
revoke all on function public.notify_member(uuid, text, uuid)     from public, anon, authenticated;
revoke all on function public.mark_notifications_read()           from public, anon;
revoke all on function public.listing_problem(public.listings)    from public, anon, authenticated;
revoke all on function public.listing_was_sent(uuid)              from public, anon;
revoke all on function public.change_listing(uuid, text)          from public, anon;
revoke all on function public.review_listing(uuid, text, text)    from public, anon;
revoke all on function public.listing_review_queue()              from public, anon;
revoke all on function public.report_listing(uuid, text)          from public, anon;
revoke all on function public.decide_report(uuid, text, text)     from public, anon;
revoke all on function public.live_listings()                     from public, anon;

grant execute on function public.has_aal2()                       to authenticated, service_role;
grant execute on function public.strong_session()                 to authenticated, service_role;
grant execute on function public.my_feature_access()              to authenticated;
grant execute on function public.mark_notifications_read()        to authenticated;
grant execute on function public.listing_was_sent(uuid)           to authenticated;
grant execute on function public.change_listing(uuid, text)       to authenticated;
grant execute on function public.review_listing(uuid, text, text) to authenticated;
grant execute on function public.listing_review_queue()           to authenticated;
grant execute on function public.live_listings()                  to authenticated;
grant execute on function public.report_listing(uuid, text)       to authenticated;
grant execute on function public.decide_report(uuid, text, text)  to authenticated;
