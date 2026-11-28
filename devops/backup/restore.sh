#!/usr/bin/env bash
# Restore an Expearti dump produced by backup.sh.
#
# Required: DATABASE_URL (prefer an empty/fresh database)
# Usage:    DATABASE_URL=... ./restore.sh /var/backups/expearti/expearti-....sql.gz
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL is required}"
FILE="${1:?usage: restore.sh <backup.sql.gz>}"

if [ ! -f "$FILE" ]; then
  echo "no such backup: $FILE" >&2
  exit 1
fi

case "$FILE" in
  *.gz) gzip -dc "$FILE" | psql --set ON_ERROR_STOP=1 "$DATABASE_URL" ;;
  *) psql --set ON_ERROR_STOP=1 "$DATABASE_URL" < "$FILE" ;;
esac

echo "restored from $FILE"
