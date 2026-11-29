# Neon PostgreSQL setup

This application uses PostgreSQL through `pg` and Drizzle. In production, `DATABASE_URL` must be present; the standalone server refuses to start without it rather than silently using process-memory persistence.

## Create a Neon database

Create a Neon project using the Free plan, then copy the pooled PostgreSQL connection string for the production branch. Keep the connection URL private and supply it only through the runtime's secret manager. Do not put it in `.env.example`, GitHub source, build arguments, or Docker image layers.

Neon currently documents a $0 Free plan with 100 CU-hours per project/month, up to 2 CU autoscaling, 1 GB Postgres storage per project (20 GB total across free projects), 5 GB public network transfer per project/month, and scale-to-zero after five minutes of inactivity. Quota exhaustion suspends compute/network service or blocks additional writes instead of upgrading the project automatically. These limits are subject to change; check Neon’s current plan page before launch. [1]

Use a pooled connection string for serverless or bursty app workloads. The app currently sets a small `pg` pool per instance. Keep Cloud Run max instances bounded so aggregate connections cannot exceed the database plan's effective limits.

## Schema and migrations

The checked-in historical Drizzle chain is incomplete/inconsistent with `drizzle/schema.ts`. The repository also includes a `pnpm db:push` command that generates and applies Drizzle migrations. Do **not** run that command against a production database until the schema and migration history have been reconciled and tested on a disposable database.

The current runtime bootstrap uses idempotent `CREATE TABLE IF NOT EXISTS` statements and adds `research_sessions.anonymousTokenHash` with `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`. It does not drop existing tables. It also does not upgrade arbitrary old columns. It now checks required columns and fails closed on schema drift rather than silently proceeding. Before using a database with existing TruthSearch data, take an export or snapshot, inspect the migration history, compare it with `drizzle/schema.ts`, and write a reviewed forward-only migration. Never use `DROP TABLE`, `DROP SCHEMA`, or a replace/recreate strategy for production data.

For a brand-new Neon project, configure `DATABASE_URL` and deploy to a temporary private service first. The first database-backed app request runs the idempotent table bootstrap. Review logs for schema errors, then test registration, login/logout, research, citations, collections, ownership isolation, and persistence after a restart. This startup bootstrap is not a substitute for a managed migration process.

## Connectivity checks

From an authorized environment with `psql` installed, test connectivity without printing the URL:

```sh
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -c 'SELECT 1;'
```

After configuring the application, use an application smoke test as well. A successful TCP/SQL check alone does not prove that every application table has the expected shape.

## References

[1]: https://neon.com/docs/introduction/plans "Neon plans and Free plan limits"
