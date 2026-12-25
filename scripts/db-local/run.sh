#!/usr/bin/env bash
# Aplica todas as migrações num Postgres 16 local e roda a checagem do marketplace.
# Uso: PGHOST=/caminho/do/socket PGPORT=5432 PGUSER=postgres bash scripts/db-local/run.sh
# Requer extensões pg_cron/pg_net "falsas" se não estiverem instaladas (veja supabase-stubs.sql).
set -euo pipefail
cd "$(dirname "$0")/../.."
P="psql -v ON_ERROR_STOP=1 -q"
$P -d postgres -c "drop database if exists mc_local" -c "create database mc_local"
$P -d mc_local -f scripts/db-local/supabase-stubs.sql >/dev/null
for f in supabase/migrations/*.sql; do $P -d mc_local -f "$f" >/dev/null || { echo "Falhou em $f"; exit 1; }; done
echo "Migrações aplicadas."
psql -q -d mc_local -f scripts/db-local/marketplace-check.sql
