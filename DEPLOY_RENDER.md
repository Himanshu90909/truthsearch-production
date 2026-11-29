# Deploy TruthSearch to Render

## Current readiness and caveats

A Render Blueprint is provided in `render.yaml`. It provisions a Node 22 web service and PostgreSQL in Singapore and wires the database's private connection string to a bounded standard `pg` pool. Do **not** run the legacy Drizzle migration against production: the original initial migration does not create all enum/table objects needed by a clean install. Reconcile the migration history with the target database and test an explicit forward-only migration before production use.

The current runtime bootstrap creates absent tables idempotently and includes a safe additive `anonymousTokenHash` column operation. It no longer drops/recreates existing tables. Production standalone startup fails without `DATABASE_URL`.

## Blueprint deployment

1. Push the reviewed project branch to GitHub and connect the repository in Render.
2. Choose **New + → Blueprint**, select the repository, and review the planned resources: web `1c-2g` (1 CPU / 2 GB RAM) and Postgres `0.1c-256mb` (0.1 CPU / 256 MB RAM). Prices checked on 2026-11-29 against Render's [compute pricing](https://render.com/pricing) and [plan documentation](https://render.com/docs/compute-plans) are $25/month and $6/month respectively ($31/month total, before any applicable usage charges). The Blueprint is not free; obtain explicit approval before provisioning.
3. Before making the service public, provision any required provider credentials in the Render dashboard (for example `NVIDIA_API_KEY` or `GEMINI_API_KEY`). Do not place credentials in `render.yaml` or source control. Paid web search is off by default; the keyless DuckDuckGo provider can be throttled by its operator.
4. Verify `DATABASE_URL` is a private/internal PostgreSQL connection string, `NODE_ENV=production`, `NODE_VERSION=22.13.1`, `PG_POOL_MAX=5`, and `SYNC_RESEARCH=true` (synchronous mode is retained because there is no durable worker/queue).
5. Deploy and confirm `/healthz` returns `200 {"status":"ok"}`. Check Render logs for migration/bootstrap errors.
6. Before real user traffic, test registration/login, owner isolation, anonymous capability access, research completion, and restart persistence using a dedicated test account and non-sensitive prompt.

## Environment variables

`DATABASE_URL` is required for the standalone production service and is injected by the Blueprint. `NODE_ENV`, `PORT`, `NODE_VERSION` are platform/runtime settings. `SEARCH_PROVIDER=duckduckgo`, `ACADEMIC_SEARCH_PROVIDER=arxiv`, and `ENABLE_PAID_SEARCH=false` are defaults. Optional API keys and limits are listed in `.env.example`. All secrets must be set in Render's dashboard, not committed.

## Migration procedure

1. Confirm the target database and deployed schema/migration history. Take a backup.
2. Repair and validate the migration chain on a disposable Render PostgreSQL database. The committed legacy `0000` is not safe as a clean-install baseline.
3. Apply only reviewed additive migrations; inspect SQL and confirm no `DROP`, table rewrite, or data deletion.
4. Deploy and verify records survive a service restart. Never use an automatic schema reset.

No Render resources have been provisioned and no deployment has been executed. The connected Render project was observed to have an empty Production environment. Provisioning requires the user's approval for paid resources, and the updated code must first reach the connected GitHub repository.
