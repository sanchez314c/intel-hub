# Intel Hub — FAQ

## Does it work without any LLM API keys?

Yes. Classification falls back to keyword matching (`keywordClassify()` in `src/pipeline/classifier.ts`). Scoring falls back to heuristic rules. Digest generation produces basic markdown listing. The full pipeline runs — articles are collected, deduplicated, classified by keyword, scored by heuristic, and stored.

## What happens when an LLM provider fails?

The `llmRegistry.chatCompletion()` method tries each provider in the fallback chain in order: Groq → DeepSeek → GLM → Mistral. If all fail, it throws. The pipeline catches this per-batch and falls back to keyword classification for that batch. No articles are lost.

## How does deduplication work?

Two passes:

1. URL normalization — strips UTM params (`utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`, `ref`, `source`) and trailing slashes, then checks against in-memory set and DB
2. SimHash — FNV-1a 64-bit hash of `title + snippet` token weights, Hamming distance < 8 = near-duplicate

Both passes check the live collection batch AND the database. See `src/pipeline/dedup.ts` and `src/shared/utils.ts`.

## What is the sweep interval?

Default: 1 hour (`SWEEP_INTERVAL_MS=3600000`). First sweep runs 3 seconds after startup. Set any interval in milliseconds via env var.

## What does `score >= 9` mean?

Articles scoring 9 or 10 are flagged as "flash-worthy" in the sweep log. A flash digest includes only these articles, covering the last 4 hours. Flash digests can be triggered on demand via `POST /api/digests/generate` with `{ "type": "flash" }`. Automatic triggering is logged but not currently implemented in the scheduler.

## Why does the Twitter adapter not require a Twitter API key?

It routes through SearXNG using `site:x.com` queries. It only works if SearXNG is running and reachable. The results are filtered to only include URLs from `x.com` or `twitter.com`.

## How are LLM costs tracked?

Each `chatCompletion()` call in `src/llm/registry.ts` records the usage from the API response to `CostTracker.recordCost()`. Costs are persisted to the `llm_costs` table. GLM is tracked at $0 (flat-rate subscription). Model pricing is in `src/tracking/cost-tracker.ts`.

## Why `.js` extensions on TypeScript imports?

This project uses NodeNext module resolution (`"moduleResolution": "NodeNext"` in `tsconfig.json`). With ESM + NodeNext, TypeScript requires import paths to use the final runtime extension. Since `tsx` runs `.ts` files directly but Node.js sees them as `.js`, the `.js` extension is correct. See the TypeScript docs on "Node16/NodeNext module resolution."

## Can I add more RSS feeds?

Yes. Set `RSS_FEEDS` as a comma-separated list of feed URLs:
```bash
RSS_FEEDS=https://techcrunch.com/feed/,https://example.com/rss
```

The default 6 feeds are defined in `src/config.ts` and are only used if `RSS_FEEDS` is not set.

## Where is the database stored?

Default: `./data/intel-hub.db` relative to the project root. Override with `INTEL_DB_PATH`.

## What is the `DataCache` used for?

`src/cache/data-cache.ts` exports a `DataCache` class with TTL + request coalescing. It exists but is not currently wired to the source adapters — it's available for reducing redundant API calls in adapters that might be called multiple times.

## How do I trigger a manual sweep?

```bash
curl -X POST http://localhost:47391/api/collect
```

Returns 409 if a sweep is already running.

## Can multiple instances run simultaneously?

No. The app uses a module-level sweep lock (`isSweeping()`) and a single SQLite connection. Run one instance per database file.
