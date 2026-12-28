#!/usr/bin/env bash
# Runs all migrations on an empty PostgreSQL database.
# The connection comes from the PG* variables. Never point it at Supabase.
set -euo pipefail
cd "$(dirname "$0")/.."

for file in tests/bootstrap.sql migrations/*.sql; do
  psql -v ON_ERROR_STOP=1 -q -o /dev/null -f "$file"
done
