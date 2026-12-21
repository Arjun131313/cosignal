#!/usr/bin/env bash
# =============================================================================
# Cosignal database tests (LOCAL ONLY).
#
# Creates a fresh, throwaway database on a local PostgreSQL server, loads the
# Supabase stand-ins (shim.sql), applies every migration in order, loads test
# fixtures, then runs each test_*.sql file inside its own transaction that is
# always rolled back. Prints PASS/FAIL per test and exits non-zero on failure.
#
# Needs a running PostgreSQL 15+ server you can connect to as a superuser.
#   PGHOST   default /tmp      (socket directory or host name)
#   PGPORT   default 54329
#   PGUSER   default postgres
# Never point this at a real Supabase project: it creates and drops databases.
# =============================================================================
set -uo pipefail

export PGHOST="${PGHOST:-/tmp}"
export PGPORT="${PGPORT:-54329}"
export PGUSER="${PGUSER:-postgres}"

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MIGRATIONS="$HERE/../migrations"
DB="cosignal_test_$$"

PSQL=(psql -X -q -v ON_ERROR_STOP=1 --no-psqlrc -d "$DB")

cleanup() { dropdb --if-exists "$DB" >/dev/null 2>&1 || true; }
trap cleanup EXIT

if ! psql -X -d postgres -Atc 'select 1' >/dev/null 2>&1; then
  echo "Cannot connect to PostgreSQL at host=$PGHOST port=$PGPORT user=$PGUSER." >&2
  echo "Start a local server first (see supabase/README.md)." >&2
  exit 2
fi

createdb "$DB" || { echo "Could not create database $DB" >&2; exit 2; }

setup() {
  local label="$1" file="$2" out
  if ! out=$("${PSQL[@]}" -f "$file" 2>&1); then
    echo "SETUP FAILED: $label"
    echo "$out" | sed 's/^/    /'
    exit 1
  fi
}

setup "shim.sql (local Supabase stand-ins)" "$HERE/shim.sql"
shopt -s nullglob
migrations=("$MIGRATIONS"/*.sql)
if [ ${#migrations[@]} -eq 0 ]; then echo "No migrations found" >&2; exit 1; fi
for m in "${migrations[@]}"; do
  setup "migration $(basename "$m")" "$m"
done
setup "helpers.sql" "$HERE/helpers.sql"
setup "seed.sql" "$HERE/seed.sql"
# Tests run as a session that has passed two-step sign-in unless they set
# request.jwt.claims themselves (test_35 checks sessions that have not).
psql -X -q -d postgres -c "alter database \"$DB\" set request.jwt.claims = '{\"aal\":\"aal2\"}'"

pass=0; fail=0; failed=()
for t in "$HERE"/test_*.sql; do
  name="$(basename "$t" .sql)"
  if out=$("${PSQL[@]}" -c 'begin' -f "$t" -c 'rollback' 2>&1); then
    echo "PASS  $name"
    pass=$((pass + 1))
  else
    echo "FAIL  $name"
    echo "$out" | grep -E 'ERROR|FAIL|psql:' | sed 's/^/        /'
    fail=$((fail + 1)); failed+=("$name")
  fi
done

echo
echo "$pass passed, $fail failed ($((pass + fail)) tests)"
[ "$fail" -eq 0 ]
