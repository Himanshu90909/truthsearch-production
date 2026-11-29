# TruthSearch architecture (repository audit)

## Runtime

- React 19 + Vite client (`client/`), served as static assets by the Express application in production.
- Express + tRPC API (`server/_core/app.ts`, `server/routers.ts`) on the same origin; standalone Node entry binds `process.env.PORT`.
- PostgreSQL through a bounded `pg` connection pool + Drizzle (`server/db.ts`, `drizzle/schema.ts`). Production standalone startup requires `DATABASE_URL`; development without it uses memory-only stores.
- Provider adapters and bounded research pipeline (`server/providers/`, `server/research.ts`) retrieve and clean web/academic material, rank evidence (lexical and optional dense), and synthesize only from fetched evidence when synthesis is configured. With no synthesis provider, extractive behavior is available.
- Authentication is email/password with scrypt and server-side random sessions (`server/auth-local.ts`). Anonymous session reads use a per-session 384-bit bearer capability; only the SHA-256 digest is persisted.
- Optional image, voice, file-extraction, and visual-analysis modules are in the same server process. Long-running background research is not a durable queue.

## Persistence and migration policy

The runtime's legacy schema bootstrap uses idempotent `CREATE TABLE IF NOT EXISTS` and one additive `ALTER ... ADD COLUMN IF NOT EXISTS`. It does not destroy existing tables. Drizzle's checked-in initial SQL does not yet match the full schema and must be reconciled and tested before adoption as the authoritative migration chain. Do not use `drizzle-kit migrate` against production until that is resolved.

## Trust boundaries

- All caller input is validated through Zod at tRPC boundaries.
- Signed-in reads require matching owner IDs. Anonymous reads require the session capability returned once at creation; tokens are not logged or placed in URLs.
- Research-page fetches accept HTTP(S) source hits and do not follow redirects. Host-level SSRF defense does not yet pin DNS resolutions to sockets, so DNS rebinding remains a residual concern.
- Provider credentials must remain server-side in environment variables.

## Local setup

1. Install Node 22 and pnpm 10 (matching the package lock metadata).
2. Copy `.env.example` to `.env` and set `DATABASE_URL` to a local PostgreSQL database for realistic development; memory fallback is nonpersistent and unsuitable for production.
3. Run `pnpm install --frozen-lockfile`, `pnpm dev`, `pnpm check`, `pnpm test`, and `pnpm build`.
4. Set optional search/synthesis provider keys on the server only. Without synthesis keys, expect the truthful extractive fallback rather than model synthesis.

See `DEPLOY_RENDER.md`, `PRODUCTION_RUNBOOK.md`, `SECURITY.md`, and `AUDIT_REPORT.md` for deployment, operational, security, and known-issue guidance.
