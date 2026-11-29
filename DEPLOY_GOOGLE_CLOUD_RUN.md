# Deploy TruthSearch to Google Cloud Run

This repository includes a Node 22 Dockerfile that builds the existing React frontend and Express/tRPC server together, serves the app from one URL, and listens on Cloud Run's `PORT` (default 8080). It excludes `.env` files from the Docker context and runs with production dependencies.

## Cost and authorization gate

Cloud Run has a monthly free usage allowance. Request-based billing currently includes 180,000 vCPU-seconds, 360,000 GiB-seconds, and 2 million requests per billing account/month (region/pricing rules apply). Usage above the allowance is billed. Google Cloud's deployment quickstart requires project billing to be enabled, so this is not a guaranteed ₹0 deployment. Other Google Cloud resources used to build/store/deploy the container or transfer data can also have separate limits or charges. Review the current pricing page and configure budget alerts before enabling deployment. A budget alert is not a hard spending cap. [1] [2]

No public Cloud Run URL has been verified. GitHub Actions run `46267435760` passed verification but failed at Google authentication because `GCP_WORKLOAD_IDENTITY_PROVIDER` was empty or unavailable to the workflow; the `gcloud run deploy` step did not run, so this workflow created or updated no Cloud Run service. Automatic push deployment remains gated by `ENABLE_CLOUD_RUN_DEPLOY=true`; one-off manual dispatch requires explicitly setting `deploy=true`. Do not deploy unless you accept Google Cloud billing terms and have reviewed the project's billing controls.

## Prerequisites

1. A Google Cloud project with billing enabled, Cloud Run Admin API and the required source-build services enabled. Source deployments use Cloud Build and Artifact Registry. [3]
2. A Neon PostgreSQL database with a tested `DATABASE_URL`. Follow [Neon database setup](DATABASE_SETUP_NEON.md). Do not run the historical Drizzle migration chain against production.
3. A runtime service identity with least-privilege access to the Secret Manager secret containing the DB connection string.
4. A Workload Identity Federation provider restricted to this exact GitHub repository and the `main` branch, plus a deploy service account with only the roles required to build and deploy this service. Do not create or upload a long-lived service-account key. [4]

## Configure GitHub Actions

In the repository settings, add these **Actions variables**:

- `ENABLE_CLOUD_RUN_DEPLOY`: set to `true` only after cost review and prerequisites.
- `GCP_PROJECT_ID`: Google Cloud project ID.
- `GCP_REGION`: chosen Cloud Run region.
- `GCP_RUN_SERVICE`: service name, for example `truthsearch`.

Add these **Actions secrets**:

- `GCP_WORKLOAD_IDENTITY_PROVIDER`: full Workload Identity Provider resource name.
- `GCP_DEPLOY_SERVICE_ACCOUNT`: deployer service-account email.

Create a Secret Manager secret named `truthsearch-database-url` containing the Neon connection URL. Grant the Cloud Run runtime identity access to this secret. Grant GitHub's deploy identity only the permissions needed for Cloud Build/source deployment, Cloud Run service updates, Artifact Registry, and `iam.serviceAccounts.actAs` on the runtime identity. Scope the identity provider condition to repository `Himanshu90909/truthsearch-production` and branch `refs/heads/main`.

The workflow runs frozen install, TypeScript, tests, and build on pull requests and pushes to `main`. Automatic Cloud Run deployment runs only after those checks pass, only on a push to `main`, and only when `ENABLE_CLOUD_RUN_DEPLOY` is exactly `true`. For a one-off manual deployment, run the workflow from the `main` branch in GitHub Actions and explicitly set the required `deploy` input to `true`; it defaults to `false`. It uses `gcloud run deploy --source .`, the repository Dockerfile, request-based billing, zero minimum instances, one maximum instance, 1 vCPU, 2 GiB RAM, and a 300-second request timeout. Actual free-tier eligibility is not guaranteed by these settings; monitor resources and quotas.

## Manual deployment

After configuring the Google Cloud project and Secret Manager, the equivalent command is:

```sh
gcloud run deploy truthsearch \
  --source . \
  --project "$GCP_PROJECT_ID" \
  --region "$GCP_REGION" \
  --port 8080 \
  --cpu 1 \
  --memory 2Gi \
  --min 0 \
  --max 1 \
  --concurrency 10 \
  --timeout 300 \
  --allow-unauthenticated \
  --set-env-vars NODE_ENV=production,SYNC_RESEARCH=true \
  --set-secrets DATABASE_URL=truthsearch-database-url:latest
```

This direct shell command creates or updates a public service and may incur charges. It was not executed; the GitHub Actions attempt failed before invoking `gcloud run deploy`.

## Post-deploy verification

After a successful deployment, open the URL shown by `gcloud run services describe` and verify the same-origin frontend and API:

```sh
curl --fail --show-error "$SERVICE_URL/healthz"
curl --fail --show-error "$SERVICE_URL/api/trpc/research.providers?input=%7B%22json%22%3A%7B%7D%7D"
```

Then test registration/login/logout, a search with at least one configured synthesis provider, citation/source alignment, session ownership with two users, restart persistence, and mobile layout. `/healthz` verifies process liveness only, not PostgreSQL readiness or provider health. Monitor Cloud Run and Neon quotas. Do not describe deployment as complete until the actual public URL and authenticated/database-backed flows have been tested.

## Rollback and deletion

Use Cloud Run's revision rollback to return traffic to a known-good revision. Before deleting services or secrets, confirm the resource names and data dependencies. Deleting a Cloud Run service does not necessarily delete Artifact Registry images, Cloud Build artifacts, logging data, or the Neon database; review each service separately to avoid leaving chargeable resources.

## References

[1]: https://cloud.google.com/run/pricing "Cloud Run pricing and free tier"
[2]: https://cloud.google.com/run/docs/quickstarts/deploy-container "Cloud Run container deployment prerequisites"
[3]: https://cloud.google.com/run/docs/deploying-source-code "Deploy source code to Cloud Run"
[4]: https://github.com/google-github-actions/auth "Google GitHub Actions authentication and Workload Identity Federation"
