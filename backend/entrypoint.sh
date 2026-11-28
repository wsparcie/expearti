#!/bin/sh
set -e

npx prisma db push

# prisma/seed.ts starts by deleting every user, trip, expense and currency, so it
# must never run on a database that holds real data. Opt in with SEED_DEMO_DATA=true.
if [ "$SEED_DEMO_DATA" = "true" ]; then
  npx prisma db seed
fi

exec npm start
