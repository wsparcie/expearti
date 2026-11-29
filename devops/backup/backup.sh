#!/usr/bin/env bash
# Dump the Expearti database (Coolify Postgres) with a retention rule.
#
# Required: DATABASE_URL
# Optional: BACKUP_DIR (default /var/backups/expearti), RETENTION_DAYS (default 14)
#
# Example cron (daily 02:15):
#   15 2 * * * DATABASE_URL=... /opt/expearti/devops/backup/backup.sh >> /var/log/expearti-backup.log 2>&1
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL is required}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/expearti}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"

mkdir -p "$BACKUP_DIR"
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
target="$BACKUP_DIR/expearti-$stamp.sql.gz"

# Write to a temp file first so a failed dump never looks like a valid backup.
pg_dump --no-owner --no-privileges --format=plain "$DATABASE_URL" \
  | gzip -9 > "$target.tmp"
mv "$target.tmp" "$target"

# Retention: delete dumps older than RETENTION_DAYS (default 14 days).
find "$BACKUP_DIR" -maxdepth 1 -type f -name 'expearti-*.sql.gz' \
  -mtime "+$RETENTION_DAYS" -print -delete

echo "backup written: $target ($(du -h "$target" | cut -f1))"
