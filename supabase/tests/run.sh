#!/usr/bin/env bash
# Runs all migrations and the database tests on an empty PostgreSQL database.
# The connection comes from the PG* variables. Never point it at Supabase.
set -euo pipefail
cd "$(dirname "$0")/.."

run() { psql -v ON_ERROR_STOP=1 -q -o /dev/null -f "$1"; }

run tests/bootstrap.sql
for migration in migrations/*.sql; do
  run "$migration"
done
psql -v ON_ERROR_STOP=1 -q -t -o /dev/null -f tests/projects.sql
echo "Database tests passed."
