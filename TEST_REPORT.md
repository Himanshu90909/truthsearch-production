# Test report

**Date:** 2026-11-29. Tests ran in the repository clone on Node 22.13.0 / pnpm 10.4.1. No live database or cloud deployment was available.

## Verified checks

| Check | Result | Evidence |
|---|---|---|
| `pnpm install --frozen-lockfile` | PASS | Completed successfully; 859 packages installed. pnpm warned that configured dependency build scripts were ignored in this environment. |
| `pnpm check` | PASS | `tsc --noEmit` completed with exit 0 after final code changes. |
| `pnpm test -- --reporter=dot` | PASS | 11 test files, 105 tests passed, 0 failed. Includes new source-index remapping, conservative claim status, and bounded local identity tests. |
| `pnpm build` | PASS | Vite client, Express bundle, and serverless bundle completed with exit 0 after final code changes. |
| Local HTTP smoke test | PASS | Development server `/healthz` returned `{"status":"ok"}` and `/` returned HTTP 200 `text/html`. This is not a production/database test. |
| `git diff --check` | PASS | No whitespace errors after documentation updates. |
| Secret-shaped source scan | PASS | No token/API-key-shaped values found. `.env.example` contains only a clearly fake localhost placeholder. |

## Not run / unavailable

| Check | Result | Reason |
|---|---|---|
| Docker image build | NOT RUN | Docker and Podman are not installed in this execution environment. |
| GitHub Actions CI | PASS | Run `46267331431` on commit `78d0486` passed frozen install, TypeScript check, all tests, and production build. |
| Cloud Run deployment or public URL smoke test | BLOCKED | Manual run `46267435760` passed verification but failed at Google authentication because `GCP_WORKLOAD_IDENTITY_PROVIDER` was empty or unavailable to the workflow. The `gcloud run deploy` step did not run; no URL was produced. |
| PostgreSQL/Neon connectivity, schema bootstrap, or migration test | NOT RUN | No `DATABASE_URL` or disposable database is available. |
| Registration/login/logout against PostgreSQL, cross-user isolation, and restart persistence | NOT RUN | Requires the unavailable DB-backed deployment. Existing unit tests cover only local in-memory lifecycle and ownership helpers. |
| Live provider/search/citation verification | NOT RUN | No external API was exercised. Unit tests do not demonstrate provider uptime, a real synthesis response, or claim entailment. |
| Mobile browser responsiveness | NOT RUN | No browser-based device-width test was run. |
| Lint | NOT CONFIGURED | `package.json` has no lint command or lint tool; TypeScript checking is reported separately and is not described as lint. |
| GitHub Actions YAML syntax and dispatch | PASS | Prettier parsed the workflow; GitHub ran the push and manual-dispatch events. The dispatch reached the Google authentication step; deployment remains blocked by the missing/unavailable WIF provider secret noted above. |

## Build warnings and known gaps

The successful build warned that `%VITE_ANALYTICS_ENDPOINT%` and `%VITE_ANALYTICS_WEBSITE_ID%` are undefined, and that a non-module analytics script could not be bundled. It also warned about large chunks, including PDF.js. These warnings did not fail the build.

The checked-in Drizzle migration history is incomplete/inconsistent with the current schema. No historical or generated migration was applied. Production startup now connects to PostgreSQL and verifies required columns before listening, but no real database test was possible. Do not run `pnpm db:push` against a production Neon database until migrations are reconciled and tested on a disposable branch.
