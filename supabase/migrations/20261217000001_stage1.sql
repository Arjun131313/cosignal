-- =============================================================================
-- Cosignal: MVP stage 1 database schema
-- =============================================================================
-- Members (investors, operators, builders) record privately agreed loans.
-- Stage 1 covers: profiles, member roles, staff roles, Companies House company
-- records, verification check outcomes and an append-only audit log.
--
-- Security model in brief:
--   * Row level security (RLS) is switched on for every table.
--   * `anon` (signed-out visitors) gets no access to anything.
--   * `authenticated` (signed-in users) gets only the table privileges listed
--     explicitly below, further narrowed by RLS policies.
--   * `service_role` (trusted server code only, never the browser) bypasses
--     RLS and is how verification results are written.
--   * We never store identity documents, images, bank balances or account
--     numbers. Verification providers hold those; we keep only pass/fail
--     outcomes and the provider's reference.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Helper: keep updated_at current
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- profiles: one row per login, created automatically on sign-up
-- -----------------------------------------------------------------------------
create table public.profiles (
  id             uuid primary key references auth.users (id) on delete cascade,
  full_name      text not null default '',
  country        text,
  location       text,
  bio            text check (bio is null or char_length(bio) <= 2000),
  phone_verified boolean not null default false,
  created_at     timestamptz default now(),
  updated_at     timestamptz default now()
);

comment on table public.profiles is
  'One row per login. Readable by its owner and by staff only; operators are shown to other members through operator_public_profiles.';

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Members may edit their own profile but must not change its id, nor mark
-- their own phone as verified (that flag is set by server code after an SMS
-- check), nor rewrite created_at. Unchanged values are allowed through so that
-- an app "upsert" sending the whole row still works.
create or replace function public.profiles_guard_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id is distinct from old.id then
    raise exception 'profiles.id cannot be changed' using errcode = '42501';
  end if;
  if current_user in ('authenticated', 'anon') then
    if new.phone_verified is distinct from old.phone_verified then
      raise exception 'phone_verified can only be set by the server' using errcode = '42501';
    end if;
    if new.created_at is distinct from old.created_at then
      raise exception 'created_at cannot be changed' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger profiles_guard_update
  before update on public.profiles
  for each row execute function public.profiles_guard_update();

-- Create a profile whenever Supabase Auth creates a user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- member_roles: what a member does on the platform (can hold several)
-- -----------------------------------------------------------------------------
create table public.member_roles (
  user_id    uuid references public.profiles (id) on delete cascade,
  role       text check (role in ('investor', 'operator', 'builder')),
  created_at timestamptz default now(),
  primary key (user_id, role)
);

comment on table public.member_roles is
  'Member roles (investor, operator, builder). Members add and remove their own; never coexists with a staff role.';

-- -----------------------------------------------------------------------------
-- staff_roles: Cosignal staff (admin, reviewer). Granted by server code only.
-- -----------------------------------------------------------------------------
create table public.staff_roles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  role    text check (role in ('admin', 'reviewer'))
);

comment on table public.staff_roles is
  'Staff logins. Written only by service_role. A staff login may not hold member roles, and vice versa.';

-- Staff and member roles must never sit on the same login. Both trigger
-- functions are SECURITY DEFINER so they can see the other table regardless
-- of the caller's RLS visibility.
create or replace function public.member_roles_block_staff()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.staff_roles s where s.user_id = new.user_id) then
    raise exception 'a staff login cannot hold member roles' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger member_roles_block_staff
  before insert or update on public.member_roles
  for each row execute function public.member_roles_block_staff();

create or replace function public.staff_roles_block_members()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.member_roles m where m.user_id = new.user_id) then
    raise exception 'a member login cannot hold staff roles' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger staff_roles_block_members
  before insert or update on public.staff_roles
  for each row execute function public.staff_roles_block_members();

-- -----------------------------------------------------------------------------
-- Helper functions used by policies and by the app
-- -----------------------------------------------------------------------------
-- SECURITY DEFINER so that policies on staff_roles / member_roles can call
-- them without recursing into their own RLS checks.
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.staff_roles s where s.user_id = auth.uid()
  );
$$;

create or replace function public.has_role(r text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.member_roles m
    where m.user_id = auth.uid() and m.role = r
  );
$$;

-- -----------------------------------------------------------------------------
-- companies: an operator's company, as checked against Companies House
-- -----------------------------------------------------------------------------
create table public.companies (
  id                       uuid primary key default gen_random_uuid(),
  owner_id                 uuid not null references public.profiles (id) on delete cascade,
  company_number           text not null unique check (company_number ~ '^[A-Z0-9]{8}$'),
  name                     text not null,
  status                   text not null,
  incorporated_on          date,
  registered_address       jsonb,
  sic_codes                text[],
  has_insolvency_history   boolean not null default false,
  has_charges              boolean not null default false,
  accounts_overdue         boolean not null default false,
  last_accounts_made_up_to date,
  source                   text not null check (source in ('companies_house', 'fixture')),
  checked_at               timestamptz not null default now()
);

create index companies_owner_id_idx on public.companies (owner_id);

comment on table public.companies is
  'Company details taken from Companies House (public record). Readable by the owner and staff only (other members see headline facts through operator_public_profiles); the owner can only delete (unlink). Inserts and updates come from server code (service_role) after a Companies House check.';

-- -----------------------------------------------------------------------------
-- company_officers: directors etc. from Companies House
-- -----------------------------------------------------------------------------
create table public.company_officers (
  id             uuid primary key default gen_random_uuid(),
  company_id     uuid references public.companies (id) on delete cascade,
  name           text not null,
  officer_role   text not null,
  appointed_on   date,
  resigned_on    date,
  matches_owner  boolean not null default false
);

create index company_officers_company_id_idx on public.company_officers (company_id);

-- -----------------------------------------------------------------------------
-- verification_checks: outcomes only. NEVER add document, image, balance or
-- account-number columns to this table.
-- -----------------------------------------------------------------------------
create table public.verification_checks (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles (id) on delete cascade,
  kind         text check (kind in ('identity', 'company', 'proof_of_funds')),
  status       text check (status in ('pending', 'passed', 'failed', 'expired')),
  provider     text not null,
  provider_ref text,
  checked_at   timestamptz,
  expires_at   timestamptz,
  created_at   timestamptz default now()
);

create index verification_checks_user_id_idx on public.verification_checks (user_id);

comment on table public.verification_checks is
  'Pass/fail outcomes from verification providers. Written by service_role only. No documents, images, balances or account numbers, ever.';

-- -----------------------------------------------------------------------------
-- audit_log: append-only record of significant actions
-- -----------------------------------------------------------------------------
create table public.audit_log (
  id         bigint generated always as identity primary key,
  actor_id   uuid,
  action     text not null,
  target     text,
  reason     text,
  created_at timestamptz default now()
);

comment on table public.audit_log is
  'Append-only. Rows are added only through public.log_event(); updates, deletes and truncation are blocked for everyone.';

create or replace function public.audit_log_block_changes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'audit_log is append-only (% blocked)', tg_op using errcode = '42501';
end;
$$;

create trigger audit_log_no_update_delete
  before update or delete on public.audit_log
  for each row execute function public.audit_log_block_changes();

create trigger audit_log_no_truncate
  before truncate on public.audit_log
  for each statement execute function public.audit_log_block_changes();

-- The only way in. Records the signed-in user (auth.uid()) as the actor, so a
-- caller cannot write entries in someone else's name.
create or replace function public.log_event(action text, target text, reason text)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_id bigint;
begin
  if action is null or btrim(action) = '' then
    raise exception 'action is required';
  end if;
  insert into public.audit_log (actor_id, action, target, reason)
  values (auth.uid(), log_event.action, log_event.target, log_event.reason)
  returning id into new_id;
  return new_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Operator directory
-- -----------------------------------------------------------------------------
-- Design choice (explained, as requested):
-- Other members must be able to see an operator's name, location, bio and
-- company headline facts, but NOT the operator's country, phone status or any
-- verification provider reference.
--
-- A profiles SELECT policy letting any member read operators' rows would expose
-- every column of those rows (country, phone_verified ...) to anyone querying
-- public.profiles directly. Column-level grants cannot fix that, because the
-- same `authenticated` role must still read ALL columns of its OWN profile;
-- Postgres column grants apply to a role, not to particular rows.
--
-- So we keep profiles private (owner + staff only) and expose operators
-- through a SECURITY DEFINER function that returns only the safe columns. The
-- view below is security_invoker (so it never silently runs with its owner's
-- rights) and simply calls that function; the function itself is the single,
-- narrow, reviewed place where RLS is stepped around. It returns nothing to a
-- caller who is not signed in.
create or replace function public.operator_public_profiles_rows()
returns table (
  id                     uuid,
  full_name              text,
  location               text,
  bio                    text,
  company_name           text,
  company_number         text,
  company_status         text,
  has_insolvency_history boolean,
  accounts_overdue       boolean,
  company_source         text,
  company_checked_at     timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.full_name, p.location, p.bio,
         c.name, c.company_number, c.status,
         c.has_insolvency_history, c.accounts_overdue,
         c.source, c.checked_at
  from public.profiles p
  join public.member_roles mr on mr.user_id = p.id and mr.role = 'operator'
  left join public.companies c on c.owner_id = p.id
  where auth.uid() is not null;
$$;

create view public.operator_public_profiles
with (security_invoker = true)
as
  select * from public.operator_public_profiles_rows();

comment on view public.operator_public_profiles is
  'Public-to-members view of operators: id, name, location, bio and company headline facts only. One row per operator company (company columns null if none yet).';

-- =============================================================================
-- Row level security
-- =============================================================================
alter table public.profiles            enable row level security;
alter table public.member_roles        enable row level security;
alter table public.staff_roles         enable row level security;
alter table public.companies           enable row level security;
alter table public.company_officers    enable row level security;
alter table public.verification_checks enable row level security;
alter table public.audit_log           enable row level security;

-- profiles --------------------------------------------------------------------
create policy profiles_select_own on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));

create policy profiles_select_staff on public.profiles
  for select to authenticated
  using ((select public.is_staff()));

create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- member_roles ----------------------------------------------------------------
create policy member_roles_select_own on public.member_roles
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy member_roles_select_staff on public.member_roles
  for select to authenticated
  using ((select public.is_staff()));

create policy member_roles_insert_own on public.member_roles
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and role in ('investor', 'operator', 'builder')
  );

create policy member_roles_delete_own on public.member_roles
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- staff_roles: read own row; staff read all; no member writes ------------------
create policy staff_roles_select_own on public.staff_roles
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy staff_roles_select_staff on public.staff_roles
  for select to authenticated
  using ((select public.is_staff()));

-- companies: owner and staff read; owner may only delete (unlink) -----------
-- Company and officer rows are facts copied from Companies House. Members must
-- not be able to write them, or an operator could clear has_insolvency_history,
-- accounts_overdue, has_charges, source or an officer's matches_owner and have
-- that shown on their public profile. So there are deliberately NO insert or
-- update policies (and no insert/update grants) for authenticated: every insert
-- and update comes from server code using the service_role key, after it has
-- checked the company against Companies House. A member may delete their own
-- company to unlink it; its officers go with it (on delete cascade).
-- Members read only their own company rows (staff read all). Other members see
-- operators' company headline facts only through operator_public_profiles,
-- so owner ids, addresses and charges are not exposed to everyone.
create policy companies_select_own on public.companies
  for select to authenticated
  using (owner_id = (select auth.uid()));

create policy companies_select_staff on public.companies
  for select to authenticated
  using ((select public.is_staff()));

create policy companies_delete_owner on public.companies
  for delete to authenticated
  using (owner_id = (select auth.uid()));

-- company_officers: members read only; writes come from service_role ---------
create policy company_officers_select on public.company_officers
  for select to authenticated
  using (exists (select 1 from public.companies c where c.id = company_id));

-- verification_checks: owner reads own; staff read all; nobody else writes -----
create policy verification_checks_select_own on public.verification_checks
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy verification_checks_select_staff on public.verification_checks
  for select to authenticated
  using ((select public.is_staff()));

-- audit_log: staff read; inserts only via log_event() --------------------------
create policy audit_log_select_staff on public.audit_log
  for select to authenticated
  using ((select public.is_staff()));

-- =============================================================================
-- Table and function privileges
-- =============================================================================
-- Supabase grants ALL on new public tables to anon, authenticated and
-- service_role by default. We take that back and grant only what is needed,
-- so that even a missing or mistaken policy cannot open up writes.
revoke all on table
  public.profiles, public.member_roles, public.staff_roles, public.companies,
  public.company_officers, public.verification_checks, public.audit_log,
  public.operator_public_profiles
from public, anon, authenticated;

grant select, update                 on public.profiles            to authenticated;
grant select, insert, delete         on public.member_roles        to authenticated;
grant select                         on public.staff_roles         to authenticated;
grant select, delete                 on public.companies           to authenticated;
grant select                         on public.company_officers    to authenticated;
grant select                         on public.verification_checks to authenticated;
grant select                         on public.audit_log           to authenticated;
grant select                         on public.operator_public_profiles to authenticated;

-- service_role (server code) keeps full access to ordinary tables, but the
-- audit log is append-only for everyone: no direct insert/update/delete/truncate.
revoke insert, update, delete, truncate on public.audit_log from service_role;
grant select on public.audit_log to service_role;
grant select on public.operator_public_profiles to service_role;

-- Functions: Postgres lets PUBLIC execute new functions by default and Supabase
-- also grants anon. Lock each one down explicitly.
revoke all on function public.is_staff()                        from public, anon;
revoke all on function public.has_role(text)                    from public, anon;
revoke all on function public.log_event(text, text, text)       from public, anon;
revoke all on function public.operator_public_profiles_rows()   from public, anon;
revoke all on function public.handle_new_user()                 from public, anon, authenticated;
revoke all on function public.member_roles_block_staff()        from public, anon, authenticated;
revoke all on function public.staff_roles_block_members()       from public, anon, authenticated;
revoke all on function public.audit_log_block_changes()         from public, anon, authenticated;
revoke all on function public.profiles_guard_update()           from public, anon, authenticated;
revoke all on function public.set_updated_at()                  from public, anon, authenticated;

grant execute on function public.is_staff()                      to authenticated, service_role;
grant execute on function public.has_role(text)                  to authenticated, service_role;
grant execute on function public.log_event(text, text, text)     to authenticated, service_role;
grant execute on function public.operator_public_profiles_rows() to authenticated, service_role;
