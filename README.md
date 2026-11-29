# HB Innovators by Himanshu Suthar

## TruthSearch

**HB Innovators by Himanshu Suthar** is the creator attribution for this TruthSearch research workspace. TruthSearch is a research workspace for asking arbitrary questions and inspecting the path from live retrieval to cited synthesis. It does not ship a demo answer bank and it does not present model-knowledge answers as sourced research — answers that fall back to the model are labeled as such.

## Snapdragon Edition (on-device AI, NPU)

TruthSearch now has a fully on-device path for **Snapdragon-powered HP PCs** (Omnibook Ultra / Omnibook 3, Snapdragon X Elite / X2 Elite). The AI stack — semantic evidence reranking (all-MiniLM-L6-v2, w8a16) and cited synthesis (Llama-v3.2-3B-Instruct, w4a16), both from [Qualcomm AI Hub](https://aihub.qualcomm.com) — runs on the Hexagon NPU via the QNN execution provider. Same research boundary, same citation audit, zero cloud AI calls: questions and evidence never leave the device, and the demo runs fully offline. See [`snapdragon/README.md`](snapdragon/README.md) and the challenge submission in [`PROPOSAL.md`](PROPOSAL.md).

## Visual Intelligence (Oct 2026)

**AI image & document understanding in the main chat** — attach a photo or a
document (PDF/DOCX/XLSX/TXT/CSV/MD) to any question: the vision engine analyzes
what is visible vs. inferred, reads text out of the image (OCR), and the thread
answer reflects your attachment alongside cited web evidence. Schema-validated
structured output, sanitized coordinates, prompt-injection defended, provider-swappable
vision chain (Gemini / HF / Groq / any OpenAI-compatible endpoint), plus **Generate image** mode in the composer (keyless), honest
"not configured" states. See [VISUAL.md](VISUAL.md).

## Startup infrastructure — accounts, collections, analytics (Oct 2026)

TruthSearch now runs as a real product, not just a demo:

- **Persistent accounts** — self-contained email + password sign-up/sign-in (scrypt hashing, per-user salt, revocable 30-day server-side sessions). No external auth service required. Signed-in users get cross-device research history; sessions are scoped to their owner server-side.
- **Collections** — organize research into named collections from the sidebar (create, assign sessions, delete). Collections are per-account and their counts are queried with a real SQL join.
- **Analytics events** — typed usage events (`research.started/completed/failed`, `account.registered`, …) with latency and source-count metadata, aggregated by an owner-only `admin.metrics` endpoint (authorized by admin role or `ADMIN_METRICS_TOKEN`).
- **Usage guards** — per-process hourly limits apply to research starts/follow-ups, login/registration, and anonymous image uploads. These are not shared across instances and must not be treated as a distributed abuse-control system.
- **Durable Postgres storage** — app data is stored in PostgreSQL through `DATABASE_URL`. The standalone production server connects and validates required columns before listening. It creates absent tables idempotently and adds the anonymous-capability column without dropping tables. The legacy Drizzle migration chain remains incomplete; do not apply `pnpm db:push` to production until reviewed against a disposable database.

## Deployment and security

Cloud Run and Neon setup, current free-tier caveats, GitHub OIDC deployment, cost gates, database migration warnings, and troubleshooting are documented in [`DEPLOYMENT_GUIDE.md`](DEPLOYMENT_GUIDE.md), [`DEPLOY_GOOGLE_CLOUD_RUN.md`](DEPLOY_GOOGLE_CLOUD_RUN.md), and [`DATABASE_SETUP_NEON.md`](DATABASE_SETUP_NEON.md). The GitHub deploy workflow is disabled by default and requires explicit `ENABLE_CLOUD_RUN_DEPLOY=true`. No live deployment is claimed. See [`SECURITY.md`](SECURITY.md) and [`AUDIT_REPORT.md`](AUDIT_REPORT.md) for controls and remaining blockers.

See [`STARTUP.md`](STARTUP.md) for the full architecture map and the phased roadmap (research platform → learning system → business infrastructure → scale).

## Research modes & evidence intelligence (SaaS upgrade — Sep 2026)

- **Four research modes** selectable in the composer: **Quick search** (fast multi-source answer), **Deep research** (more queries, up to 36 sources), **Academic** (routes queries to scholarly providers — arXiv, OpenAlex, Europe PMC, Crossref), and **Verify a claim** (fact-check framing with a clear verdict: confirmed / partially confirmed / not supported by the retrieved evidence).
- **Claim-level evidence statuses**: exact passage matching confirms the presence of quoted text but does not prove semantic entailment. Non-conflicting extracted evidence remains *Partially supported* until an entailment verifier is available; contradiction flags remain heuristic. The system avoids labeling score-threshold results as semantically verified.
- **PDF report export**: completed research can be exported as a printable report containing the answer, the full evidence trail with claim statuses, conflicting evidence, sources with quality scores, and the citation-audit summary. Uses the browser print pipeline (`Export report` → Print → Save as PDF).
- **Workspace history**: the desktop sidebar now lists real past research sessions (previously a placeholder); click any entry to reopen it.
- Mode-aware research plans are also surfaced in the plan preview endpoint (`research.plan` now accepts a `mode`), and follow-ups inherit the session's original research mode.
- **Tests**: query planning, evidence source-index remapping, conservative claim statuses, local auth lifecycle, and provider behavior are covered by the test suite. See [`TEST_REPORT.md`](TEST_REPORT.md) for the current observed test result and unavailable integration checks.

## No-card operating mode

The default web adapter is keyless DuckDuckGo search (no API card needed) with the public Wikipedia API as automatic fallback; the default academic adapter is Semantic Scholar. After the first fetch round, the research agent also browses hop 2: it follows the most relevant links on the top fetched pages (bounded to 2 pages x 4 links) and reads them as extra sources. For even stronger coverage, configure Brave or Tavily using project secrets; if a selected paid provider is not configured, the session fails explicitly rather than falling back to fabricated data.

**No-key synthesis behavior**: the production build currently includes an optional keyless Pollinations synthesis provider unless `POLLINATIONS_SYNTHESIS=false`. It depends on a third-party service and is not guaranteed to remain available or free. If there is no configured synthesis model and no usable evidence, the request fails explicitly rather than fabricating citations. Review provider terms and the actual `research.providers`/`research.health` response for each deployment.

## NVIDIA NIM integration (Nemotron 3 Ultra synthesis backend)

TruthSearch's synthesis chain now speaks to [NVIDIA NIM](https://build.nvidia.com) — NVIDIA's hosted inference API with a free OpenAI-compatible endpoint. When `NVIDIA_API_KEY` is set, the flagship **Nemotron 3 Ultra** (`nvidia/nemotron-3-ultra-550b-a55b`, 550B-A55B hybrid Mamba-Transformer MoE, 1M context) answers code/general synthesis, and the omni-modal **Nemotron 3 Nano Omni** (`nvidia/nemotron-3-nano-omni-30b-a3b-reasoning`) serves the vision chain.

**Setup** — create a free account at [build.nvidia.com](https://build.nvidia.com), generate an API key (`nvapi-…`), then set on the TruthSearch deployment:

- `NVIDIA_API_KEY` — the key from build.nvidia.com (activates the provider)
- `NVIDIA_MODEL` (optional) — pin a different default model, e.g. `nvidia/nemotron-3.5-lightning-30b-a3b`. Per-kind overrides: `NVIDIA_MODEL_VISION`, `NVIDIA_MODEL_CODE`, `NVIDIA_MODEL_GENERAL`
- `NVIDIA_BASE_URL` (optional) — defaults to `https://integrate.api.nvidia.com/v1`; point it at a self-hosted NIM microservice if you run your own GPUs
- `NVIDIA_THINKING` (optional) — Nemotron models reason before answering; thinking is **off by default** because hidden reasoning makes a deep-research answer 5-8x slower and overruns serverless limits (e.g. Vercel Hobby's 60s function cap). Set `NVIDIA_THINKING=true` when you run a standalone server (or Vercel Pro with a higher `maxDuration`) and want maximum answer depth.

## Voice questions & spoken answers (Gnani AI)

TruthSearch speaks Indian languages. With `GNANI_API_KEY` set (create one in the [Gnani API dashboard](https://app.gnani.ai)), two buttons appear:

- **Mic button** in the hero composer — record a question in Hindi, English or code-mixed Hinglish; Gnani **Prisma v2.5** transcribes it (trained on 14M+ hours of telephonic audio, `indic-auto` detects the language; audio is converted client-side to 16 kHz mono WAV) and the text lands in the question box.
- **Listen button** on every answer — Gnani **Timbre v2.5** reads the evidence-backed conclusion aloud (mp3, `language=auto` detects script; markdown is stripped so it reads prose, not syntax).

Environment variables:

- `GNANI_API_KEY` — the key from the Gnani dashboard (activates the voice layer)
- `GNANI_BASE_URL` (optional) — defaults to `https://api.vachana.ai`

Without a key the buttons simply stay hidden; everything else works unchanged. Voice calls are proxied server-side so the key never reaches the browser.

When configured, NVIDIA is tried first in the synthesis chain (ahead of FreeLLMAPI, Hugging Face, Gemini, and Groq); the rest of the chain remains as fallback, so answers stay honest even when NVIDIA rate-limits.

## FreeLLMAPI integration (free self-hosted LLM backend)

TruthSearch's synthesis and vision chains accept any OpenAI-compatible endpoint, including a self-hosted [FreeLLMAPI](https://github.com/tashfeenahmed/freellmapi) router: 34 free-tier providers behind one `/v1` endpoint, with per-key quota tracking and automatic failover when a provider is rate-limited.

**Setup** — run FreeLLMAPI (Docker: `docker run -p 3001:3001 ghcr.io/tashfeenahmed/freellmapi`, or see its [install guide](https://github.com/tashfeenahmed/freellmapi/blob/main/docs/en/install/01-install.md)), add your free provider keys in its dashboard, create a unified key, then set on the TruthSearch deployment:

- `FREELLMAPI_BASE_URL` — your instance's URL, e.g. `http://localhost:3001` (a trailing `/v1` is tolerated)
- `FREELLMAPI_API_KEY` — the unified key from the Keys page (`freellmapi-…`)
- `FREELLMAPI_MODEL` (optional) — pin a specific model; defaults to `auto`, letting the router pick the best available free model and fall over on rate limits. Per-kind overrides: `FREELLMAPI_MODEL_VISION`, `FREELLMAPI_MODEL_CODE`, `FREELLMAPI_MODEL_GENERAL`

When configured, FreeLLMAPI is tried first in the synthesis chain (ahead of Hugging Face, Gemini, and Groq) and serves the vision chain as well; existing providers remain as fallbacks, and the zero-key extractive mode still applies when nothing is configured.

## Research boundary

A session creates bounded query variants, calls live providers, canonicalizes and deduplicates URLs, fetches only public HTTP(S) pages, rejects private-network targets, extracts readable passages, scores source quality from observable signals, ranks evidence lexically, and asks the server-side LLM to synthesize only from the retrieved evidence. Pages that cannot be fetched are reported with per-reason counts (blocked, unsupported content type, no readable text, timed out) instead of failing silently. The interface exposes completed backend stages, source URLs, quality signals, and an evidence trail; it does not expose private chain-of-thought.

## Explanatory synthesis (research first, then causes)

Answers are written in a fixed structure — Direct answer, Why it happens (causal analysis), Evidence and sources, Conflicting evidence, Limitations, Conclusion, Suggested follow-up questions — so a question is not answered with a bare list of sources. The synthesis model is instructed to explain the mechanisms and causes behind the answer in plain language, reasoning across the retrieved evidence, while every factual sentence still cites the retrieved passages. The citation audit rejects any answer whose `[n]` references do not exist in the retrieved evidence.

## Answer models

The production backend is the Base44 serverless function included in this repository at `server/base44/truthsearchResearch.ts` and deployed at `https://solene-7c76de54.base44.app/functions/truthsearchResearch`. It runs the full research pipeline — query planning, live multi-source search (Wikipedia, arXiv, Europe PMC), evidence ranking, and causal synthesis — and the Vercel frontend calls it directly.

Synthesis runs through a three-provider free-tier chain with automatic failover, internally (like Perplexity, with no model picker in the UI):

1. **Google Gemini 2.5 Flash** (primary; `GEMINI_API_KEY`, free tier ~1,500 requests/day, includes vision for image questions)
2. **Groq GPT-OSS-120b, then Qwen3.8-27b** (fallback; `GROK_API_KEY`, free daily-reset limits, sub-second latency)
3. **Hugging Face Inference Providers router** (last resort; `HF_API_KEY`, with `Qwen/Qwen3.8-27B` as the primary routed model and automatic fallback)

If every provider fails, synthesis fails explicitly with the per-provider reasons; nothing is fabricated. Attached images are fetched, base64-inlined, and passed to the vision-capable primary as inline image parts, so a user can upload an image and ask about it. Models are never trained or hosted here — they are called as remote services.

The frontend server (`server/research.ts`) keeps the same no-card research boundary: bounded query variants, live providers, canonicalization and deduplication, readable-passage extraction, quality scoring, and explicit per-reason failure counts instead of silent fallbacks.

## Local development

Run `pnpm dev` for the application, `pnpm check` for TypeScript validation, `pnpm test` for unit tests, and `pnpm build` for the production bundle. Set `SEARCH_PROVIDER=wikipedia` and `ACADEMIC_SEARCH_PROVIDER=semanticScholar` for the no-card path. The application still requires the managed database and built-in server-side LLM variables supplied by the hosting environment.

## Limitations recorded intentionally

Public providers can throttle or reject requests. Some pages block automated retrieval or expose little readable text. Cross-source contradiction detection is currently conservative and should be expanded with labelled entailment data. Qwen3.8-27B inference is routed remotely; actual 27B fine-tuning requires an external GPU-capable worker and is documented in [`training/README.md`](training/README.md), not performed inside the constrained single-process web runtime.
