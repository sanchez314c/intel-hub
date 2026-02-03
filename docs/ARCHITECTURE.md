# Intel Hub — Architecture

## Overview

Intel Hub is a single-process Node.js service with three functional layers:

1. **Ingestion layer** — 7 source adapters collect raw articles in parallel
2. **Pipeline layer** — 5-stage processing: dedup → classify → score → persist → broadcast
3. **Web layer** — Express REST API + WebSocket server serving a vanilla JS dashboard

## Component Map

```
src/index.ts
├── Engine (src/engine.ts)
│   └── Scheduler (src/scheduler/scheduler.ts)
│       ├── runSweep() every SWEEP_INTERVAL_MS
│       └── checkDigestTriggers() every 5 min
│
├── startServer() (src/web/server.ts)
│   ├── Express REST (11 endpoints)
│   └── WebSocketServer (ws)
│
└── eventBus (src/shared/events.ts)
    └── TypedEventEmitter — wires pipeline events to WebSocket broadcast
```

## Pipeline Flow

```
Scheduler.doSweep()
  └── orchestrator.runSweep()
        │
        ├── Stage 1: sourceRegistry.collectAll()
        │     └── Promise.allSettled([adapter.collect()...])
        │           adapters: searxng, hackernews, reddit, twitter, rss, alpaca, newsapi
        │
        ├── Stage 2: dedup(rawArticles)
        │     ├── normalizeUrl() — strips UTM params, trailing slashes
        │     ├── articlesRepo.exists(url) — DB URL check
        │     ├── simHash(title + snippet) — FNV-1a 64-bit
        │     └── hammingDistance(fp, existing) < 8 — near-dupe check
        │
        ├── Stage 3: classify(uniqueArticles)
        │     ├── llmRegistry.chatCompletion() — batched, temp 0.2
        │     │     prompt: classifyPrompt() from src/llm/prompts.ts
        │     └── keywordClassify() fallback if LLM fails/unavailable
        │
        ├── Stage 4: score(classifiedArticles)
        │     ├── llmRegistry.chatCompletion() — batched, temp 0.1
        │     │     prompt: scorePrompt() from src/llm/prompts.ts
        │     └── heuristic scoring fallback
        │
        └── Stage 5: articlesRepo.insertBatch() + eventBus.emit("article:batch")
              └── server.ts wires eventBus → WebSocket broadcast
```

## LLM Fallback Chain

```
llmRegistry.chatCompletion()
  └── tries in order until one succeeds:
        1. Groq (llama-3.3-70b-versatile)  — timeout 30s
        2. DeepSeek (deepseek-chat)         — timeout 60s, strips <think> blocks
        3. GLM/Z.AI (glm-5)                 — timeout 120s, stream: false required
        4. Mistral (mistral-large-latest)   — timeout 60s
```

Provider is enabled only if its API key is non-empty. If no providers configured, system runs in keyword-only mode.

## Database Schema (SQLite)

```
articles         — scored articles, fingerprints, dedup keys, topics (JSON), scores
digests          — daily/weekly/flash digest content with period metadata
sources          — source health: success/error counts, avg latency (EMA)
topics           — topic category config (seeded at startup)
collection_jobs  — per-sweep job records with stage counts and LLM cost
llm_costs        — per-request cost records with input/output token counts
```

WAL mode enabled. 9 indexes tuned for: time-based queries, score sorting, fingerprint lookups, topic filtering.

## Event Bus

`eventBus` (TypedEventEmitter in `src/shared/events.ts`) is the decoupling mechanism between the pipeline and the web layer.

13 event types:
- `article:new`, `article:batch`
- `digest:generated`
- `sweep:started`, `sweep:progress`, `sweep:completed`, `sweep:error`
- `source:health`
- `stats:update`, `cost:update`
- `engine:started`, `engine:stopped`

`server.ts` subscribes to all of these and broadcasts them to connected WebSocket clients.

## Scheduler Timing

```
startup + 3s     → initial sweep
every 1h         → scheduled sweep (SWEEP_INTERVAL_MS)
every 5m         → digest check
  6:00 AM ET     → daily digest trigger
  Sunday 6 AM ET → weekly digest trigger
score >= 9       → flash-worthy flag (manual trigger or future automation)
```

## Source Adapter Interface

```typescript
interface SourceAdapter {
  id: string;
  name: string;
  enabled: boolean;
  collect(): Promise<RawArticle[]>;
}
```

All 7 adapters live in `src/sources/`. Registered in `SourceRegistry` constructor. Collection is parallel via `Promise.allSettled()` — one failed adapter never blocks others.

## Key Design Decisions

- **No build step**: `tsx` runs TypeScript directly. Eliminates CI/CD complexity.
- **Single SQLite file**: Simple deployment, no external DB dependency.
- **Module-level singletons**: `db`, `eventBus`, `llmRegistry`, `sourceRegistry`, `dataCache`, `costTracker` are all module-level exports. This is intentional for a single-process service.
- **Sweep guard**: `isSweeping()` in `orchestrator.ts` is a module-level boolean preventing concurrent sweeps.
- **EMA latency**: Source health uses exponential moving average (`0.8 * old + 0.2 * new`) for smoothed latency tracking.
