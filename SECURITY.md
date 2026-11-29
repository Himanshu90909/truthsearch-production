# Security policy and controls

## Reporting

Please report suspected vulnerabilities privately to the repository owner rather than posting exploit details publicly. Include the affected route, reproduction steps, impact, and a safe contact method.

## Data access

Signed-in research reads are filtered by user ID. Anonymous research uses a per-session high-entropy bearer capability; only its SHA-256 digest is stored in PostgreSQL. Keep the returned capability private: possession grants access to that anonymous session. The client holds it in runtime memory, not in a URL or local storage. Anonymous history listing intentionally returns no records.

Local passwords are hashed with scrypt. Local session deletion is awaited before logout reports success. Local account provider IDs are deterministic SHA-256-derived values that fit the current database column width.

## Secrets and deployment

Never commit `.env`, credentials, private keys, API tokens, or production dumps. `.dockerignore` excludes `.env` files from image build contexts. Put provider and database secrets in hosting-provider secret storage. Diagnostics must not disclose secret values. Admin metrics authorization uses the `x-admin-metrics-token` request header rather than a URL/query parameter to reduce exposure in access logs. Use TLS for production and rotate any credential that may have been exposed.

GitHub deployment uses OIDC / Workload Identity Federation and is disabled by default. Set the repository variable `ENABLE_CLOUD_RUN_DEPLOY=true` only after configuring Google Cloud identity, billing, service settings, and secrets. Do not store a service-account private key in GitHub. Keep the database connection URL in Google Secret Manager and grant access only to the Cloud Run runtime identity. CI must never print secret values.

## Database changes

The application must not drop or recreate data-bearing tables during startup. The runtime schema bootstrap creates absent tables and adds the anonymous-session hash column; it does not automatically repair arbitrary schema drift. Schema changes must be forward-only, reviewed migrations. Back up production and test changes on a disposable Neon branch or database first. The checked-in historical Drizzle migration chain is known to be incomplete/inconsistent with the current schema; do not run `pnpm db:push` or those migrations against production until reconciled and reviewed.

## Network and input safety

Search-result URLs are constrained to HTTP(S), and page redirects are rejected to reduce redirect-based SSRF. Continue to validate any new outbound destination and avoid fetching user-supplied URLs unless they pass the same controls. Validate all API inputs and constrain upload size/type.

## Abuse controls and limitations

Registration, login, research starts, research follow-ups, and anonymous image uploads now use per-process hourly limits. They are not a distributed limiter; their state is reset on restart and is not shared across instances. Client IP extraction depends on forwarded headers and the hosting proxy chain. Before scaling beyond one instance, use a shared rate limiter and configure trusted proxy behavior. The app does not yet enforce durable per-account image-storage quotas or automatically purge all uploaded attachment objects. Configure retention and storage policy at the storage provider.

Research passage validation proves that quoted text was present in fetched content, not that each AI-generated sentence is logically entailed by it. Claim statuses are conservative and avoid treating score thresholds as semantic proof. Never present a citation as independent verification of a claim.

## Operational response

Restrict operator access, monitor spend and quota alerts, and inspect logs for sensitive content. Do not log passwords, bearer capabilities, API keys, database URLs, or uploaded document contents. If private-session access is suspected, invalidate affected capabilities through a reviewed operation; do not dump sensitive session data into logs.
