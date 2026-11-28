#!/bin/sh
set -e

# Apply committed migrations (baseline in prisma/migrations). No more `db push`.
npx prisma migrate deploy

# Always ensure reference data (currencies) exists; the seed is idempotent.
# Demo data only runs when SEED_DEMO_DATA=true *and* the database has no users,
# so it can never wipe a real deployment.
npx prisma db seed

exec npm start
