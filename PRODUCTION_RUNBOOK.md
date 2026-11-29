# Production runbook

## Deployment state

This repository is prepared for Cloud Run, but no GCP project, Neon database, GitHub OIDC provider, deployment, or public URL was configured in this task. The deploy job is disabled by default. Do not report the application as live until the deployment URL and production flows have been verified.

Cloud Run deployment requires billing to be enabled. Free usage is quota-limited and does not guarantee that every related Google Cloud resource remains free. Review [Cloud Run pricing and deployment prerequisites](DEPLOYMENT_GUIDE.md) and configure budget alerts before enabling the GitHub deploy gate.

## Health and startup

- `GET /healthz` is a **liveness** endpoint that returns HTTP 200 while the Express app is serving. It does not query PostgreSQL or providers.
- The standalone production process requires `DATABASE_URL`, connects to PostgreSQL, applies the idempotent initial table bootstrap, and checks required columns before it begins listening. Schema drift fails closed and requires a reviewed migration. The container binds to Cloud Run's `PORT` (default 8080).
- A PostgreSQL `SELECT 1` check and application-level read/write test must be performed by the operator after configuring Neon. No such test was possible in this task.

## First deploy checklist

1. Review `SECURITY.md`, `DATABASE_SETUP_NEON.md`, and `DEPLOY_GOOGLE_CLOUD_RUN.md`.
2. Confirm the Cloud Run project has billing enabled and agree to the spend risk. Cloud Run may bill usage past free quotas; do not enable the deploy workflow under a strict no-billing policy.
3. Create a Neon Free database, save the pooled URL to Secret Manager as `truthsearch-database-url`, and grant only the Cloud Run runtime identity access.
4. Reconcile the legacy Drizzle migration chain on a disposable database. Never run `pnpm db:push` or historical migrations on production until the entire schema and data impact have been reviewed.
5. Configure Workload Identity Federation for this repository and `main` branch, required GitHub variables/secrets, and least-privilege deployment IAM.
6. Set `ENABLE_CLOUD_RUN_DEPLOY=true` only after cost and access review; push a verified commit to `main`.
7. Verify `/healthz`, `/api/trpc/research.providers`, registration/login/logout, research, citations, session ownership, database persistence after a revision restart, and mobile layout.
8. Record the live URL and actual test evidence. Verify Cloud Run and Neon usage dashboards.

## Incident response

1. Check the Cloud Run revision logs, service status, `/healthz`, and the latest deployment commit.
2. For database errors, preserve data; do not drop/recreate tables. Export or snapshot first. Compare schema and migration history before repair.
3. For provider outages, disable the affected provider or switch only to a configured provider. Keep user-facing configuration failures explicit.
4. Rotate exposed keys at their source provider and update Secret Manager. Never paste key values into logs or issues.
5. If anonymous-session access is suspected, treat the bearer capability as a credential and invalidate affected capabilities through a reviewed database operation. Do not log the session content.
6. To reduce cloud spend, disable the GitHub deploy variable, set Cloud Run maximum instances to zero or delete the service only after confirming the impact, and review retained build images, logs, secrets, and database resources separately.

## Backup and recovery

Use Neon’s plan-specific restore/export capabilities and retain encrypted offsite exports with restricted access. The Free plan currently documents limited instant-restore history and one manual snapshot; verify current availability and retention before relying on either as a backup. Periodically rehearse a restore into a separate database and validate users, sessions, citations, and collections before switching traffic. Do not assume backups are automatic or permanent on a free tier.

## Scaling limits

Research currently executes in-process; research and abuse throttles are process-local. Cloud Run deployments use max instances 1 in the provided workflow. Do not raise the maximum or depend on long-running jobs surviving a restart until durable queueing and shared rate limiting are added. Keep timeouts and concurrency bounded, and verify any longer research query against the Cloud Run timeout.
