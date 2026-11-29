# Production runbook

## Health and startup

- Liveness: `GET /healthz` returns HTTP 200 while the Express process is serving.
- The standalone production process requires `DATABASE_URL` and binds to Render's `PORT`; it exits instead of silently using in-memory persistence when the DB URL is absent.
- The current health route is process liveness only. Verify PostgreSQL connectivity in logs and with an application-level read/write smoke test; it is not a DB readiness check.

## First deploy checklist

- Confirm Node 22 and `NODE_ENV=production`.
- Provision Render PostgreSQL, set provider keys as dashboard secrets, and restrict access to operators.
- Resolve the known incomplete legacy Drizzle migration before using migration tooling. Test changes on disposable PostgreSQL and back up first.
- Test registration, login/logout, research, citations, history, anonymous token access, owner isolation, and one restart.
- Verify real configured provider health in `research.health`; configured does not guarantee external availability.

## Incident response

1. Check Render deploy logs and `GET /healthz`.
2. For database errors, preserve the database; do not drop/recreate tables. Take a snapshot before any repair.
3. For provider outages, disable the affected provider or switch only to a configured provider; user-facing errors should remain explicit.
4. Rotate leaked keys immediately in their source provider and update Render secret values; never paste key values into issue comments.
5. If private-session access is suspected, invalidate active sessions/capabilities by rotating or clearing affected records through a separately reviewed data operation; do not dump sensitive content into logs.

## Backup and recovery

Use Render PostgreSQL's available backup/snapshot features and retain offsite exports encrypted with restricted access. Periodically rehearse restore into a separate database and validate users, sessions, citations, and collections before switching application traffic. The exact retention/restore capability depends on the selected Render plan; confirm it in the Render dashboard before launch.

## Scaling limits

Research currently executes in-process, and hourly throttles are process-local. Do not horizontally scale or depend on long-running jobs surviving deploy/restart until a durable queue/worker and shared rate limiter are introduced. Keep research concurrency and user-facing timeout expectations bounded.
