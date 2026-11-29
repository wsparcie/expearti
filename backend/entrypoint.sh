#!/bin/sh
set -e

# Apply committed migrations (baseline in prisma/migrations). No more `db push`.
npx prisma migrate deploy

# Seed reference data (currencies) only outside production. In production a
# restart must never mutate the database: reference data is applied by the
# one-off seed job in the Helm release, and demo data is never created unless
# SEED_DEMO_DATA=true *and* the database has no users (see prisma/seed.ts).
if [ "${NODE_ENV}" != "production" ]; then
  npx prisma db seed
fi

exec npm start
