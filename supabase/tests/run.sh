#!/usr/bin/env bash
# Runs the leaderboard migration and its tests on a throwaway local PostgreSQL
# (no Supabase needed). Usage: supabase/tests/run.sh
# Needs PostgreSQL 15+ binaries (initdb, pg_ctl, psql).
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
# PostgreSQL won't run as root; re-run as the postgres user on a copy of the SQL it can read.
if [ "$(id -u)" = 0 ]; then
  tmp="$(mktemp -d)"; cp -r "$here/.." "$tmp/supabase"; chown -R postgres "$tmp"
  exec runuser -u postgres -- bash "$tmp/supabase/tests/run.sh"
fi
bin="${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
data="$(mktemp -d)"
port="${PG_PORT:-54331}"
cleanup() { "$bin/pg_ctl" -D "$data" -m immediate stop >/dev/null 2>&1 || true; }
trap cleanup EXIT

"$bin/initdb" -D "$data" -U postgres --auth=trust >/dev/null
"$bin/pg_ctl" -D "$data" -o "-p $port -k $data -c listen_addresses=''" -w start >/dev/null
psql=(psql -h "$data" -p "$port" -U postgres -v ON_ERROR_STOP=1 -q)

"${psql[@]}" -c 'create database doggydoku_test;'
# Supabase's API roles.
"${psql[@]}" -d doggydoku_test -c "create role anon nologin; create role authenticated nologin;"
for f in "$here"/../migrations/*.sql; do "${psql[@]}" -d doggydoku_test -f "$f"; done
"${psql[@]}" -d doggydoku_test -f "$here/leaderboard.test.sql"
echo "leaderboard SQL tests passed"
