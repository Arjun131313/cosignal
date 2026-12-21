#!/usr/bin/env bash
# =============================================================================
# A private, throwaway copy of the database and sign-in service for signed-in
# browser tests. LOCAL ONLY: nothing here touches a hosted Supabase project.
#
# Uses the same open-source parts Supabase runs (PostgREST for data, Auth for
# sign-in) as plain programs, so it works where Docker images cannot be
# downloaded. `supabase start` does the same job where they can.
#
#   e2e-live/local/stack.sh start   # needs PostgreSQL on PGHOST/PGPORT (see supabase/README.md)
#   e2e-live/local/stack.sh stop
#
# start writes $DIR/env with the values the app and tests need.
# =============================================================================
set -euo pipefail
export PGHOST="${PGHOST:-/tmp}" PGPORT="${PGPORT:-54329}" PGUSER="${PGUSER:-postgres}"
DIR="${LOCAL_STACK_DIR:-/tmp/cosignal-local}"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DB=cosignal_local
PGRST=v14.1
AUTH=v2.184.0

stop() { for p in "$DIR"/*.pid; do [ -f "$p" ] && kill "$(cat "$p")" 2>/dev/null || true; rm -f "$p"; done; }
[ "${1:-}" = stop ] && { stop; exit 0; }
[ "${1:-}" = start ] || { echo "usage: $0 start|stop" >&2; exit 2; }

mkdir -p "$DIR/auth"; stop
[ -x "$DIR/postgrest" ] || curl -fsSL "https://github.com/PostgREST/postgrest/releases/download/$PGRST/postgrest-$PGRST-linux-static-x86-64.tar.xz" | tar xJ -C "$DIR"
[ -x "$DIR/auth/auth" ] || curl -fsSL "https://github.com/supabase/auth/releases/download/$AUTH/auth-$AUTH-x86.tar.gz" | tar xz -C "$DIR/auth"

dropdb --if-exists --force "$DB"; createdb "$DB"
sql() { psql -X -q -v ON_ERROR_STOP=1 -d "$DB" "$@"; }
sql <<'SQL'
do $$ declare r text; begin
  foreach r in array array['anon', 'authenticated', 'service_role', 'supabase_auth_admin', 'authenticator'] loop
    if not exists (select 1 from pg_roles where rolname = r) then execute format('create role %I', r); end if;
  end loop;
end $$;
alter role service_role bypassrls;
alter role authenticator login noinherit;
alter role supabase_auth_admin login createrole;
grant anon, authenticated, service_role to authenticator;
create schema if not exists auth authorization supabase_auth_admin;
alter role supabase_auth_admin set search_path = auth;
grant create on database cosignal_local to supabase_auth_admin;
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables    to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
create schema if not exists storage;
create table if not exists storage.buckets (id text primary key, name text not null, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
SQL

SECRET=$(head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n')
export GOTRUE_DB_DRIVER=postgres DATABASE_URL="postgres://supabase_auth_admin@localhost:$PGPORT/$DB?sslmode=disable" \
  GOTRUE_SITE_URL=http://localhost:3200 API_EXTERNAL_URL=http://localhost:54321/auth/v1 GOTRUE_JWT_SECRET="$SECRET" GOTRUE_JWT_AUD=authenticated \
  GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated GOTRUE_JWT_ADMIN_ROLES=service_role GOTRUE_JWT_EXP=3600 GOTRUE_API_HOST=127.0.0.1 PORT=54391 \
  GOTRUE_MAILER_AUTOCONFIRM=true GOTRUE_EXTERNAL_EMAIL_ENABLED=true GOTRUE_DISABLE_SIGNUP=false GOTRUE_MFA_TOTP_ENROLL_ENABLED=true GOTRUE_MFA_TOTP_VERIFY_ENABLED=true \
  GOTRUE_RATE_LIMIT_VERIFY=1000 GOTRUE_RATE_LIMIT_TOKEN_REFRESH=1000
(cd "$DIR/auth" && ./auth migrate >"$DIR/auth.log" 2>&1) || { tail -5 "$DIR/auth.log"; exit 1; }
sql -c 'grant usage on schema auth to anon, authenticated, service_role, postgres'
for m in "$HERE"/../../supabase/migrations/*.sql; do sql -f "$m"; done
sql -c 'grant all on all tables in schema public to postgres' -c 'grant select on public.member_roles to supabase_auth_admin' >/dev/null

(cd "$DIR/auth" && exec ./auth serve >>"$DIR/auth.log" 2>&1) & echo $! >"$DIR/auth.pid"
PGRST_DB_URI="postgres://authenticator@localhost:$PGPORT/$DB" PGRST_DB_SCHEMAS=public PGRST_DB_ANON_ROLE=anon PGRST_JWT_SECRET="$SECRET" \
  PGRST_DB_MAX_ROWS=1000 PGRST_SERVER_HOST=127.0.0.1 PGRST_SERVER_PORT=54390 "$DIR/postgrest" >"$DIR/rest.log" 2>&1 & echo $! >"$DIR/rest.pid"
SECRET="$SECRET" OUT="$DIR/env" node "$HERE/gateway.mjs" >"$DIR/gateway.log" 2>&1 & echo $! >"$DIR/gateway.pid"
for _ in $(seq 40); do
  curl -fs http://127.0.0.1:54321/auth/v1/health >/dev/null 2>&1 && curl -s http://127.0.0.1:54390/ >/dev/null 2>&1 && [ -s "$DIR/env" ] && { echo "Local copy ready. Values are in $DIR/env"; exit 0; }
  sleep 0.5
done
echo "Did not start. See the logs in $DIR" >&2; exit 1
