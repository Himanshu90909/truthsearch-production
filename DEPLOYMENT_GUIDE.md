# TruthSearch deployment guide

## Chosen topology

The existing application is a single Node web service: Vite produces the React client and the bundled Express/tRPC server serves both the frontend and API from one origin. The intended low-cost stack is Cloud Run + Neon PostgreSQL + GitHub Actions. This preserves the existing architecture and does not require rewriting it for Workers.

The repository contains a Node 22 production Dockerfile and `.github/workflows/deploy.yml`. CI verifies pull requests and pushes to `main`. Deployment stays disabled until the repository owner sets `ENABLE_CLOUD_RUN_DEPLOY=true` and configures Google Cloud OIDC, project variables, and a Secret Manager database secret. See [Cloud Run setup](DEPLOY_GOOGLE_CLOUD_RUN.md).

## Cost and free-tier evaluation

**Google Cloud Run — compatible, but not guaranteed ₹0.** Cloud Run currently lists a monthly request-based free allowance of 180,000 vCPU-seconds, 360,000 GiB-seconds, and 2 million requests per billing account/month. Deployment requires project billing to be enabled, so free allowance does not provide a strict no-billing-account guarantee. Usage past allowance or separate billable resources can cost money. Free usage is aggregated by billing account and can vary by region/pricing. This is the most compatible target, but it is not an assured ₹0 service. Do not enable the deploy gate without reviewing billing risk and usage. [1] [2]

**Neon PostgreSQL Free — compatible, quota-limited.** Neon currently documents a permanent $0 plan with no card required, 100 CU-hours per project/month, autoscaling up to 2 CU, 1 GB database storage per project (20 GB total across free projects), 5 GB network transfer per project/month, and compute sleep after five minutes. Exhausting compute/network suspends service; storage limit blocks writes until data is reduced. This can host a small project database but is not unlimited or uptime-guaranteed. [3]

**Koyeb Free — technically possible for a preview, not recommended as the production fallback.** Official docs list one free web-service instance per organization at 0.1 vCPU, 512 MB RAM, and 2 GB SSD, restricted to Frankfurt or Washington, D.C., with no persistent volumes or custom scaling; it scales to zero after one hour without traffic. The app can use external Neon storage, but 512 MB/0.1 vCPU is a tight runtime envelope for the existing application and its research/visual dependencies. Koyeb's free database has only five compute-hours/month and 1 GB storage, so it is not a dependable always-available substitute database. [4] [5]

**Northflank Sandbox — not strictly zero-risk.** The current official pricing page lists two services, two jobs, one database, up to $20/month of Northflank Cloud resources, and always-on service behavior; it also requires a valid payment method. Paid usage is metered by the second. Its free allowance is attractive for a trial, but payment method and billable metered services make it unsuitable for a hard ₹0 guarantee without account-specific controls. Sandbox resource sizing is limited and should be confirmed in the account before trying the app. [6]

**Cloudflare Workers/Pages — not selected.** The existing server depends on Express, Node APIs, PostgreSQL drivers, synchronous research operations, and several server-side packages. Adapting it to Workers would require a substantial runtime compatibility rewrite and different database/connection handling. This would be a larger change than using a container host and would not guarantee a better cost or feature fit.

### Recommendation

Use Cloud Run only if the owner accepts an active billing account, monitors usage, and enables the explicit workflow gate. If the requirement is literal ₹0 with no billing account or possibility of a charge, none of the verified options provides a suitable production-grade guarantee for this existing server. Do not silently switch to a provider requiring a payment method or claim a free tier is unlimited.

## Database setup

Create a Neon Free project, store its pooled connection string in Secret Manager, and set it as `DATABASE_URL`. No production database was created or connected during this task. The checked-in Drizzle migration history is incomplete/inconsistent. Do not run `pnpm db:push` against production. Reconcile and test migrations on a disposable Neon branch first. See [Neon setup and migration cautions](DATABASE_SETUP_NEON.md).

## Testing and limitations

Local frozen dependency installation, TypeScript check, tests, and production build are recorded in `TEST_REPORT.md`. PostgreSQL, authentication persistence, external providers, cloud deployment, and public URL checks require credentials and services unavailable in this task. The app currently exposes `/healthz` as process liveness only; it is not a database-readiness check.

Research and abuse throttles are single-process and can be interrupted by instance termination. Keep Cloud Run maximum instances conservative until durable queueing and shared throttling are implemented.

## Troubleshooting

**Container fails immediately:** check Cloud Run revision logs and confirm the `DATABASE_URL` Secret Manager version exists and is readable by the runtime identity. Verify the image uses Node 22 and starts `node dist/index.js` on `PORT`.

**`/healthz` responds but data requests fail:** `/healthz` checks process liveness only. Inspect database connectivity, Neon compute/quota status, TLS/connection settings, and schema logs. Avoid destructive schema repair. Compare existing columns against `drizzle/schema.ts` and test a reviewed migration on a disposable branch.

**Search returns a provider/configuration error:** inspect `research.providers` and `research.health`, confirm provider key names and current terms, and configure required secrets through Secret Manager. Do not treat a fallback provider as guaranteed or invent citations when no sources are retrieved.

**GitHub deploy is skipped:** it is disabled unless `ENABLE_CLOUD_RUN_DEPLOY` is exactly `true`; it also only runs after successful checks on a push to `main`. Verify required GCP variables, OIDC secrets, provider repository/branch conditions, and deploy service-account permissions. Never solve authentication by committing a service-account key.

## References

[1]: https://cloud.google.com/run/pricing "Cloud Run pricing and free tier"
[2]: https://cloud.google.com/run/docs/quickstarts/deploy-container "Cloud Run container deployment prerequisites"
[3]: https://neon.com/docs/introduction/plans "Neon plans and Free plan limits"
[4]: https://www.koyeb.com/docs/reference/instances "Koyeb instance types and Free Instance limits"
[5]: https://www.koyeb.com/docs/databases "Koyeb database instance limits"
[6]: https://northflank.com/pricing "Northflank pricing"
