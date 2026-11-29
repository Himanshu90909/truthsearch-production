# TruthSearch baseline audit

**Audit date:** 2026-11-29
**Audited ref:** `main` at `0c9216e5f3164fb88141a3eedd5392325631a19f`
**Method:** reviewed project structure, manifests, database/bootstrap, routers, auth, research pipeline, core server, frontend, tests, Docker/deployment docs and executed available checks.

## Executive summary

This is a substantial existing React/Vite + Express/tRPC TypeScript product, not an empty scaffold. It has real DuckDuckGo and academic provider adapters, retrieval/evidence extraction, local password auth, Postgres/Neon support, and an active test suite. However, the checked-in state was **not safe to call production-ready**. Critical session ownership gaps exposed private session history by numeric ID, and an automatic schema-shape repair dropped tables with `CASCADE`, risking irreversible data loss. The checked-in Drizzle migration is incomplete/inconsistent, and Render deployment artifacts were absent.

## Severity-ranked findings

### Critical

- **Private-session IDOR:** unauthenticated `research.list` and `research.get` supplied no owner filter; an anonymous caller could enumerate history and fetch full session content. The same unscoped read fed anonymous follow-up and feedback.
- **Destructive schema bootstrap:** incompatible/missing columns triggered `DROP TABLE ... CASCADE` then recreation at startup, silently destroying persisted data.

### High

- **Collection IDOR side effect:** deleting a collection detached sessions by collection ID before proving that the collection belonged to the caller.
- **SSRF redirect bypass:** source-page retrieval validated only the initial URL and followed redirects automatically.
- **Persistence fallback:** missing `DATABASE_URL` selected process-memory stores, losing data on restart and diverging across replicas. The standalone production server should refuse this mode.
- **Migration integrity:** committed migration uses PostgreSQL enum types without creating them and omits the visual tables present in the schema; it cannot be relied on as a complete clean-install migration.
- **Node runtime mismatch:** Docker image used Node 20 while package engines require Node 22; Docker ignored the lockfile.

### Medium

- Authentication endpoints have no shared/distributed login or registration rate limiter (research-only in-memory limiter does not protect scrypt endpoints).
- Runtime is a single synchronous/background-in-process research worker; long jobs may be lost on restart and multi-instance rate limits are not shared.
- Dense embeddings are optional; inference failures fall back to zero dense scores. Existing ML test explicitly logs that the model is unavailable and skips semantic assertion in constrained environments.
- Claim contradiction detection is heuristic; exact quotation presence does not establish entailment or independent factual verification.
- No committed Render Blueprint, `.env.example`, health route, or Render-specific operational/runbook documentation existed.
- Frontend feedback is local/browser storage despite copy suggesting synced learning; image-generation mode and attachments need further UI-flow verification.

### Low / quality

- Vite build emits large chunks (notably PDF.js and multi-language assets) and warns about bundles over 500 kB.
- pnpm 10 ignored package-level `pnpm.overrides` / patched dependencies in the baseline; the settings have been moved into `pnpm-workspace.yaml` and verified by a frozen install.

## Changes in this working patch

- Replaced public numeric-ID session access with SHA-256-hashed, 384-bit anonymous bearer capabilities; signed-in sessions remain owner-scoped. Anonymous users no longer receive an all-user history listing.
- Removed the startup DROP/recreate branch; added only an additive nullable capability column and a forward migration file.
- Scoped collection detachment to the authenticated owner and verify collection ownership before side effects.
- Blocked automatic redirects while fetching research pages.
- Updated Docker to Node 22 and frozen dependency installation.
- Fixed development runtime startup crash from CommonJS `require("express")` in the ESM playground router.
- Added `/healthz`, production refusal to start without `DATABASE_URL`, Render Blueprint, environment template, and operational docs.
- Replaced the Neon-only HTTP database adapter with a bounded standard `pg` pool so Render-managed PostgreSQL connection strings are supported; corrected current Render plan IDs.

## Remaining issues / blockers

- The GitHub connector's CLI authorization remains invalid. A user-provided credential was confirmed to have push access to the target repository; it was used transiently and not stored. Because it was sent in chat, it should be revoked and replaced after this task.
- Render account access is available, but no TruthSearch service or database exists yet. Paid provisioning still requires explicit approval; no deployment or live-provider smoke test has been attempted.
- Existing historical Drizzle migration is still inconsistent. Do not run it against production; regenerate a full, tested migration chain after establishing actual deployment migration state.
- Full anonymous research-history persistence and token recovery across browser reloads are not implemented; active session capability lives in component memory. No raw token is persisted to local storage.
- No disposable PostgreSQL instance was available for migration/database integration tests.
