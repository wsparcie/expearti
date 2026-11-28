# Operations runbook

Remaining items from the hardening list that are **infra/ops** (not application
code). Everything codeable is in `main`; use this as the checklist to finish
the deployment.

## Required CI checks (E28)

`main` must require the CI jobs before merge. This needs a repo **admin** token
(the workspace token is not admin). In Gitea → repo → Settings → Branches → edit
the `main` protection, enable "Require status checks" and add exactly:

```
CI / gitleaks (pull_request)
CI / build (backend, npm) (pull_request)
CI / build (frontend, npm) (pull_request)
```

Optionally require 1 approval. CI already runs lint (non-blocking), typecheck,
unit tests, e2e, build and gitleaks on every PR.

## Backups (E25)

See `devops/backup/README.md`. Schedule on the Coolify host, keep `BACKUP_DIR`
off the DB volume, and test a restore after each migration:

```
15 2 * * * root DATABASE_URL='postgresql://...' /opt/expearti/devops/backup/backup.sh >> /var/log/expearti-backup.log 2>&1
```

## Monitoring (E26)

- Container probe: `GET /wakacyjne/health` returns `200 {status:"ok"}`, or `503`
  with a per-dependency breakdown when Postgres/Redis are down.
- Add an external blackbox probe in Grafana against that URL.
- Alerts: 5xx rate, `/health` != 200, BullMQ backlog (queue `email-notifications`),
  and stale currency rates (`GET /currencies/status` → `stale: true`).

## Rotate and purge the leaked Postgres credential (E30)

The file `devops/kubernetes/database/postgresql-secret.yaml` was removed from the
tree, but the value still exists in earlier commits. Do both:

1. **Rotate** the database password on the real Postgres (create/alter role),
   update the Coolify/secret store, and restart the backend.
2. **Purge history** (rewrites `main`; coordinate, then force-push):
   ```
   git clone --mirror <repo> expearti.git
   cd expearti.git
   git filter-repo --path devops/kubernetes/database/postgresql-secret.yaml --invert-paths
   git push --force
   ```
   Then have everyone re-clone. Create the secret out of band
   (`kubectl create secret generic postgresql-secret --from-literal=...`).

## Cloudflare Access path bypass (semicolon)

Cloudflare Access path rules can be bypassed with a path-confusion payload such
as `GET /api/admin;/health`: some proxies/edge rules match the first segment but
forward the raw path (including the `;`) to the origin. Do **not** rely on a
Cloudflare Access rule scoped to `/api/admin*` alone to protect admin endpoints.

Required steps:

1. Put Cloudflare Access in front of the **whole** host, or at least the whole
   `/api` prefix, rather than individual admin sub-paths.
2. Normalise/deny suspicious paths at the edge before they reach the origin:
   reject any request whose decoded path contains `;` or a repeated `//` segment
   (e.g. a Cloudflare transform/WAF rule or an nginx `location` that matches and
   `return 403` on `;`).
3. Keep the application-level controls as the real boundary: the API's global
   auth guard and role guard (admin routes require `Role.ADMIN`) must be the
   last line of defence, not the Cloudflare Access rule.

## Public exposure (G34)

Only after A/B are verified:

1. Cloudflare tunnel route `expearti.ksztabert.eu → 10.0.20.21:3050` (+ 130.fw
   rule and the Coolify port rule).
2. `real_ip` from `CF-Connecting-IP` at the proxy; keep `app.set('trust proxy')`
   and the throttler's CF handling.
3. Cloudflare Access in front of any admin paths (see the semicolon-bypass
   section above — scope it to the whole host/prefix, not sub-paths).
4. Run an outside smoke test (login, create trip, add expense, settlement, export,
   `/health`) and a pentest against a **backed-up** database.
