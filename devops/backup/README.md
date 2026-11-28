# Expearti database backups

`backup.sh` dumps the Coolify Postgres database and keeps `RETENTION_DAYS`
(default 14) days of daily dumps. `restore.sh` loads a dump back.

## Schedule (Coolify host)

```
# /etc/cron.d/expearti-backup
15 2 * * * root DATABASE_URL='postgresql://...' /opt/expearti/devops/backup/backup.sh >> /var/log/expearti-backup.log 2>&1
```

Keep `BACKUP_DIR` (default `/var/backups/expearti`) on a different disk/bucket
than the database volume, and copy it off the host.

Use a `pg_dump` whose major version matches the server (Postgres 17 here);
e.g. `PATH=/usr/lib/postgresql/17/bin:$PATH`.

## Restore

Always restore into a fresh database first and verify it before touching prod:

```
psql "$DATABASE_URL" -c 'create database restore_test'
RESTORE_URL="${DATABASE_URL%/*}/restore_test"
DATABASE_URL="$RESTORE_URL" ./restore.sh /var/backups/expearti/expearti-YYYYMMDDTHHMMSSZ.sql.gz
psql "$RESTORE_URL" -c 'select count(*) from "User";'
```

Retention: dumps older than `RETENTION_DAYS` are deleted by `backup.sh`. Test a
restore at least after every schema migration.
