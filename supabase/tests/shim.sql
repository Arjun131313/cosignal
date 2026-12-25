-- =============================================================================
-- LOCAL TESTING ONLY. NOT DEPLOYED. NEVER RUN THIS AGAINST SUPABASE.
-- =============================================================================
-- A real Supabase database already has the roles, the `auth` schema and the
-- auth.uid() function. Plain PostgreSQL does not, so this file creates the
-- smallest stand-ins needed for our migration and tests to run on a throwaway
-- local database (see run.sh). It lives under tests/ so the Supabase CLI never
-- treats it as a migration.
-- =============================================================================

-- Roles the Supabase API uses. service_role bypasses RLS, as on Supabase.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin noinherit bypassrls;
  end if;
end;
$$;

-- Minimal auth schema.
create schema if not exists auth;

create table if not exists auth.users (
  id                 uuid primary key,
  email              text,
  raw_user_meta_data jsonb,
  email_confirmed_at timestamptz default now()
);

-- Two-step sign-in factors (only the columns our functions read).
create table if not exists auth.mfa_factors (
  id      uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  status  text not null
);

-- Signed-in sessions (only the columns our functions read).
create table if not exists auth.sessions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  created_at   timestamptz default now(),
  refreshed_at timestamp,
  not_after    timestamptz
);

-- On Supabase, auth.uid() reads the signed-in user's id from the request's
-- JWT. Tests imitate a signed-in user by setting request.jwt.claim.sub.
create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

-- On Supabase, auth.jwt() returns the request's JWT claims. Tests set
-- request.jwt.claims (for example '{"aal":"aal2"}') when they need them.
create or replace function auth.jwt()
returns jsonb
language sql
stable
as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb
$$;

grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.jwt() to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;

-- Imitate Supabase's default grants so that the tests catch anything the
-- migration forgets to revoke: Supabase gives anon, authenticated and
-- service_role full rights on new objects in the public schema.
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables    to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;

-- File storage: only the table our migration writes to.
create schema if not exists storage;
create table if not exists storage.buckets (
  id                 text primary key,
  name               text not null,
  public             boolean default false,
  file_size_limit    bigint,
  allowed_mime_types text[]
);
