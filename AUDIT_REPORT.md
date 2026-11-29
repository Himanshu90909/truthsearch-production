# TruthSearch repository audit

**Audit date:** 2026-11-29
**Repository:** `Himanshu90909/truthsearch-production`
**Base revision:** `1dff9f574c647ea66159c8a56deb27517c222b0e` (branch `main`)
**Scope:** repository structure, TypeScript/React frontend, Express/tRPC API, local auth, PostgreSQL bootstrap/schema/migrations, search and evidence pipeline, Docker, CI/CD, and local tests/build.

## Existing architecture

This is an existing full-stack React/Vite + Express/tRPC application. It includes local email/password accounts, PostgreSQL persistence through `pg` and Drizzle, research session ownership controls, search provider adapters, source retrieval and ranking, exact-text passage matching, AI synthesis adapters, image/document handling, visual analysis, and a single-process deployment path that serves the frontend and API from one origin. The application has a Node 22 engine requirement and a frozen pnpm lockfile. The audit did not replace the product with a template.

## Confirmed findings and changes made

- **Evidence source references were persisted against filtered sources without adjusting source indices.** This could associate an exact evidence quote with the wrong saved source or omit it. Added source-index remapping before returning research evidence to persistence and a regression test (`server/research.ts`, `server/research.test.ts`).
- **Heuristic evidence scores were treated as semantic claim verification, and persistence hard-coded every claim as verified.** Evidence matching confirms text provenance, not that a proposition is entailed. Claim classification now remains `partial` unless contradiction heuristics flag it, and persistence writes the computed status instead of hard-coding verified. Database citation flags are set only for a verified status. Contradiction detection remains heuristic and is not independent fact verification.
- **Follow-up research bypassed the research limiter.** The follow-up endpoint now applies the existing hourly limit. Registration and login now have per-process request limits; anonymous image uploads also have request limits. Expired rate-limit entries are pruned rather than clearing every active bucket at once.
- **Logout returned success before local-session revocation completed.** It now awaits deletion before returning success and clearing cookies.
- **Long valid email addresses could overflow `users.openId varchar(64)`.** Local account IDs now use a deterministic SHA-256-derived key bounded to the existing column width; no schema change or data migration is required for new registrations.
- **A failed startup could exit with status 0 after being caught and logged.** Startup failures now set a nonzero process exit code. Production startup also connects to PostgreSQL and checks required columns before listening.
- **Docker build context did not exclude `.env` files.** `.dockerignore` now excludes `.env` and `.env.*` (while allowing the non-secret `.env.example`). The Dockerfile uses Node 22, a production dependency stage, and Cloud Run's default port 8080.
- **Admin metrics accepted its bearer token in query input.** It now reads `x-admin-metrics-token` from the request header so the credential is less likely to appear in access URLs/logs.
- **Automated CI was absent.** Added `.github/workflows/deploy.yml` to run frozen install, TypeScript check, tests, and production build on pull requests and pushes to `main`. Cloud Run deploy is gated by the repository variable `ENABLE_CLOUD_RUN_DEPLOY=true`; it uses GitHub OIDC / Workload Identity Federation rather than a long-lived service-account key.

## Remaining launch blockers and limitations

1. **No live deployment was completed.** GitHub Actions run `46267435760` passed verification but failed at `google-github-actions/auth@v3` because the `GCP_WORKLOAD_IDENTITY_PROVIDER` secret was empty or unavailable to the workflow. The `gcloud run deploy` step did not run; this workflow created or updated no Cloud Run service, and no public URL is available to test.
2. **Neon/PostgreSQL behavior is not integration-tested.** No disposable or production PostgreSQL database was available. The committed Drizzle migration chain is incomplete/inconsistent with the current schema. Do not run `pnpm db:push` or historical migrations against a production database until they are reconciled on a disposable branch and reviewed. The runtime bootstrap uses `CREATE TABLE IF NOT EXISTS`, adds the anonymous-token column, and now validates required columns before serving; it fails closed on detected column drift and does not automatically alter or drop existing data.
3. **Rate limits remain process-local.** The new protections are useful for a single instance but are not distributed, and the client IP is derived from forwarded headers. A shared limiter and trusted proxy configuration are required before horizontally scaling or relying on the limiter as a hard abuse boundary.
4. **Provider/API functionality was not live-tested.** No external provider calls, paid API calls, citations against live web pages, or synthesis responses were exercised. Keys remain optional and are not present in this environment. A missing provider may limit specific functionality; do not interpret a passing unit test as a live provider check.
5. **Research citations are not full claim-level entailment verification.** Retrieved quotation matching verifies that a passage exists in retrieved page content. The app cannot currently prove that each generated factual sentence follows from a cited passage. The revised claim status avoids calling heuristic evidence “verified,” but answer-level citation coverage still needs dedicated entailment and uncited-assertion checks.
6. **No configured lint command exists.** CI runs TypeScript, tests, and build. A separate lint rule-set should be selected and added rather than representing typechecking as lint.
7. **The existing frontend build has pre-existing warnings.** Vite reported undefined analytics placeholders and non-module analytics script handling in `client/index.html`; it also reported large chunks (including PDF.js and code/diagram assets). These did not fail the build but should be addressed before performance-sensitive launch.
8. **No authenticated registration/login, DB persistence across restart, user-isolation against a real DB, mobile browser, or deployment health test was possible here.** Existing tests include in-memory ownership behavior; they do not replace integration testing.

## Deployment cost decision

Cloud Run has a documented monthly no-charge allowance, but Google requires project billing to be enabled for deployment and usage beyond the free allowance or separate billable products can incur charges. The GitHub deploy job therefore stays disabled until the repository owner explicitly sets `ENABLE_CLOUD_RUN_DEPLOY=true` and configures GCP identity/project settings. A strict ₹0 guarantee cannot be made for Cloud Run. Neon documents a permanent $0 Free plan with enforced compute, storage, and network quotas; exceeding those quotas suspends/restricts service rather than automatically upgrading. Current limits and fallback comparison are documented in `DEPLOYMENT_GUIDE.md`.

## Reproducible checks

The repository was installed with `pnpm install --frozen-lockfile`. The updated code passed `pnpm check`, 105 unit tests, and `pnpm build`. A local development smoke test returned HTTP 200 for `/healthz` and the frontend root. The build still reports analytics-placeholder and large-chunk warnings. Post-change verification is recorded in `TEST_REPORT.md`. No database, cloud, Docker image, GitHub Actions run, or public URL verification is claimed.

## References

[1]: https://cloud.google.com/run/pricing "Cloud Run pricing and free tier"
[2]: https://cloud.google.com/run/docs/quickstarts/deploy-container "Cloud Run container deployment prerequisites"
[3]: https://neon.com/docs/introduction/plans "Neon plans and Free plan limits"
[4]: https://northflank.com/pricing "Northflank pricing"
[5]: https://www.koyeb.com/docs/reference/instances "Koyeb instance types and Free Instance limits"
[6]: https://www.koyeb.com/docs/databases "Koyeb database instance limits"
