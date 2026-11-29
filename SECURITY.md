# Security policy and controls

## Reporting

Please report suspected vulnerabilities privately to the repository owner rather than posting exploit details publicly. Include affected route, reproduction steps, impact, and a safe contact method.

## Data access

Signed-in research reads are filtered by user ID. Anonymous research uses a per-session high-entropy bearer capability; only its SHA-256 digest is stored in PostgreSQL. Keep the returned capability private: possession grants access to that anonymous session. The client holds it in runtime memory, not in a URL or local storage. Anonymous history listing intentionally returns no records.

## Secrets and deployment

Never commit `.env`, credentials, private keys, API tokens, or production dumps. Put provider and database secrets in the hosting provider's secret environment variables. Diagnostics must not disclose secret values. Use TLS for production and rotate any credential that may have been exposed.

## Database changes

The application must not drop or recreate tables during startup. Schema changes must be forward-only, reviewed migrations. Back up production before migration and test against a disposable PostgreSQL database first. The repository's legacy initial migration is known to be incomplete; treat it as untrusted until reconciled with a real deployment's migration history.

## Network and input safety

Search-result URLs are constrained to HTTP(S), and page redirects are rejected to prevent redirect-based SSRF. Continue to validate any new outbound destination and avoid fetching user-supplied URLs unless they pass the same controls. Validate all API inputs on the server and constrain upload size/type.

## Operational limits

The current in-memory abuse limiter is per-process and not suitable as the sole protection for a multi-instance production service. Add a shared limiter before scaling. Review logs for sensitive content; do not log passwords, bearer capabilities, API keys, or uploaded document contents.
