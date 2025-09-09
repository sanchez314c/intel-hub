# Intel Hub — AI Assistant Context

## What This Project Does

Intel Hub is an autonomous intelligence gathering service. It runs a continuous scheduled loop that:

1. Pulls articles from 7 source adapters in parallel
2. Deduplicates using URL normalization + SimHash (FNV-1a 64-bit, Hamming distance < 8)
3. Classifies into 8 topic categories via LLM fallback chain (Groq → DeepSeek → GLM → Mistral)
4. Scores articles 1-10 for significance using batched LLM calls
5. Persists everything to SQLite (WAL mode)
6. Streams real-time updates to a dark-neon dashboard over WebSocket

Zero build step required. Runs directly from TypeScript via `tsx`.

## Tech Stack

- TypeScript 5.7, ESM (`"type": "module"`), target ES2022
- Express 4 + ws (WebSocket) for the web layer
- better-sqlite3 with WAL mode for all persistence
- tsx runtime — no compilation needed
- Vanilla JS frontend (zero dependencies in the browser)
- Node.js 20+ required

## Key Files

| File | Purpose |
|---|---|
| `src/index.ts` | Entry point — wires Engine + server + signal handlers |
| `src/engine.ts` | Orchestrates scheduler, exposes `getState()` |
| `src/config.ts` | All env vars with defaults, also exports `PROJECT_ROOT` |
| `src/pipeline/orchestrator.ts` | The 5-stage sweep: COLLECT → DEDUP → CLASSIFY → SCORE → STORE |
| `src/pipeline/dedup.ts` | SimHash fingerprinting + URL dedup |
| `src/pipeline/classifier.ts` | Batched LLM classification + keyword fallback |
| `src/pipeline/scorer.ts` | Batched LLM scoring 1-10 |
| `src/pipeline/synthesizer.ts` | Daily/weekly/flash digest generation |
| `src/llm/registry.ts` | LLM provider registry with automatic fallback chain |
| `src/llm/prompts.ts` | All LLM prompt templates |
| `src/scheduler/scheduler.ts` | Hourly sweep timer + digest check every 5 min |
| `src/sources/registry.ts` | Source adapter registry, parallel collection |
| `src/sources/*.ts` | 7 adapters: searxng, hackernews, reddit, twitter, rss, alpaca, newsapi |
| `src/db/schema.ts` | SQLite schema (6 tables) + migration runner |
| `src/db/repositories.ts` | All DB access — articles, digests, sources, jobs, costs |
| `src/web/server.ts` | Express routes (11 endpoints) + WebSocket broadcast |
| `src/web/public/index.html` | Full dashboard — single file, vanilla JS |
| `src/shared/types.ts` | All TypeScript types — RawArticle, ScoredArticle, Digest, etc. |
| `src/shared/events.ts` | Typed event bus (13 event types) |
| `src/shared/utils.ts` | simHash, hammingDistance, normalizeUrl, parseJsonSafe, Throttle |
| `src/cache/data-cache.ts` | TTL cache with request coalescing |
| `src/tracking/cost-tracker.ts` | Per-provider LLM cost tracking with model pricing table |

## Build Commands

```bash
./run-source-linux.sh     # Recommended: kills stale processes, checks deps, starts
npm start                 # Raw: tsx src/index.ts
npm run dev               # Watch mode: tsx watch src/index.ts
npm run typecheck         # Type check only, no emit
```

No compilation step. `tsx` runs TypeScript directly.

## Environment Variables

All config lives in `src/config.ts`. Variables read from `.env` or `~/.api-keys`.

```
WEB_PORT=47391
SEARXNG_URL=http://localhost:36694
GROQ_API_KEY=
DEEPSEEK_API_KEY=
ZAI_API_KEY=
MISTRAL_API_KEY=
ALPACA_API_KEY_ID=
ALPACA_API_SECRET_KEY=
NEWSAPI_KEY=
SWEEP_INTERVAL_MS=3600000
FLASH_SCORE_THRESHOLD=9
DAILY_DIGEST_HOUR=6
MAX_ARTICLES_PER_SWEEP=100
CLASSIFY_BATCH_SIZE=30
DEDUP_WINDOW_HOURS=72
INTEL_DB_PATH=./data/intel-hub.db
RSS_FEEDS=comma,separated,urls
```

## Gotchas

- **GLM/Z.AI quirk**: Must set `stream: false` explicitly in request body. JSON mode is set separately. See `src/llm/registry.ts` line 108-113.
- **DeepSeek `<think>` stripping**: Reasoning models emit `<think>...</think>` blocks before JSON output. Both `registry.ts` and `parseJsonSafe()` strip these.
- **No build step**: `tsconfig.json` has `outDir: "dist"` but it's only used by `tsc --noEmit`. Never run `tsc` to build — use `tsx`.
- **ESM imports require `.js` extensions**: Even though files are `.ts`, imports use `.js` suffix. This is correct for NodeNext module resolution.
- **SQLite database location**: Default is `./data/intel-hub.db` relative to project root, overrideable via `INTEL_DB_PATH`.
- **Concurrent sweep guard**: `isSweeping()` in `orchestrator.ts` is a module-level boolean — only one sweep can run at a time. `POST /api/collect` returns 409 if already sweeping.
- **Flash digest does NOT auto-trigger**: Flash-worthy articles are detected but the flash digest must be triggered manually or via scheduler (scheduler currently does not auto-trigger it — only logs).
- **Twitter adapter uses SearXNG**: It queries `site:x.com` through SearXNG. No Twitter/X API key needed. Only works if SearXNG is running.
- **DataCache is not used by source adapters** (yet): `src/cache/data-cache.ts` exists and is exported, but source adapters do not currently call it.

## Dashboard

URL: `http://localhost:47391`

WebSocket events the frontend listens for: `article:new`, `article:batch`, `digest:generated`, `sweep:started`, `sweep:progress`, `sweep:completed`, `sweep:error`, `source:health`, `stats:update`, `cost:update`.

Initial state is pushed to new WebSocket connections as `{ type: "state", data: engine.getState() }`.
