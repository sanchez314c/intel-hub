# Contributing to Intel Hub

Thanks for your interest in contributing.

## Getting Set Up

1. Fork the repo and clone your fork
2. `npm install` in the project root
3. Copy your API keys into `~/.api-keys` or a local `.env` file (see `.env.example` or `src/config.ts` for variable names)
4. Run `./run-source-linux.sh` to start the dev server
5. The dashboard loads at `http://localhost:47391`

No build step is required. tsx runs TypeScript directly.

## Project Structure

```
src/
  index.ts              Entry point — creates Engine, starts server, handles SIGINT/SIGTERM
  engine.ts             Main orchestrator — seeds topics, logs source status, exposes getState()
  config.ts             All env vars loaded via dotenv, exported as typed const object
  sources/
    registry.ts         SourceRegistry — registers adapters, collectAll() with health tracking
    types.ts            SourceAdapter interface and raw API response types
    searxng-adapter.ts  10 topic-keyed queries in parallel, Throttle(6, 200)
    hackernews-adapter.ts  Front page + 5 search queries via Algolia
    reddit-adapter.ts   7 subreddits sequential with 500ms delay
    twitter-adapter.ts  site:x.com queries through SearXNG
    rss-adapter.ts      Built-in XML/Atom parser, no external deps
    alpaca-adapter.ts   Alpaca Markets financial news API
    newsapi-adapter.ts  Top headlines + 4 topic queries
  pipeline/
    orchestrator.ts     runSweep() — 5-stage COLLECT→DEDUP→CLASSIFY→SCORE→STORE
    dedup.ts            dedup() — URL normalization + SimHash with DB fingerprint check
    classifier.ts       classify() — batched LLM calls, keyword fallback
    scorer.ts           score() — batched LLM calls, heuristic fallback
    synthesizer.ts      generateDigest() — daily/weekly/flash, LLM or basic markdown
    types.ts            DedupResult, ClassifyResult, ScoreResult, ClassifyItem, ScoreItem
  llm/
    registry.ts         LLMRegistry — fallback chain, chatCompletion(), <think> stripping
    prompts.ts          classifyPrompt(), scorePrompt(), digestPrompt()
    types.ts            LLMProvider, LLMResponse, ChatMessage, ChatCompletionResponse
  db/
    schema.ts           6-table DDL + indexes, runMigrations()
    database.ts         Singleton connection with WAL mode, withTransaction()
    repositories.ts     articlesRepo, digestsRepo, sourcesRepo, topicsRepo, jobsRepo, llmCostsRepo, seedTopics()
  scheduler/
    scheduler.ts        Scheduler — sweep interval, digest check every 5 min, ET timezone
    types.ts            SchedulerConfig, SchedulerState
  web/
    server.ts           Express + WebSocket server, 11 REST endpoints, event bus wiring
    public/index.html   Single-file dark-neon dashboard (vanilla JS)
  shared/
    types.ts            All shared interfaces: RawArticle, ClassifiedArticle, ScoredArticle, Digest, etc.
    events.ts           TypedEventEmitter with 13 typed event types
    utils.ts            generateId, simHash, hammingDistance, normalizeUrl, parseJsonSafe, Throttle
  cache/
    data-cache.ts       DataCache — TTL cache with inflight request coalescing
  tracking/
    cost-tracker.ts     CostTracker — per-model pricing, recordCost(), SQLite persistence
```

## Code Standards

- TypeScript strict mode is on. All type errors must be resolved before submitting: `npm run typecheck`
- Keep files under 200 lines where possible. The existing adapters are good reference for target size.
- Follow the established patterns:
  - Use `TypedEventEmitter` (`eventBus`) for cross-module communication
  - Use the repository pattern for all SQLite access — no raw `db.prepare` calls outside `db/repositories.ts`
  - Implement `SourceAdapter` interface for new sources
  - Use `Throttle` from `shared/utils.ts` for any external API calls
  - Use `parseJsonSafe` when consuming LLM JSON output
- No external XML/RSS parser dependencies. The RSS adapter uses built-in regex intentionally.
- Errors in source adapters should be swallowed and return `[]` — a failed source must not abort the entire sweep.

## Adding a Source Adapter

1. Create `src/sources/your-adapter.ts` implementing `SourceAdapter` from `src/sources/types.ts`
2. Register it in the `SourceRegistry` constructor in `src/sources/registry.ts`
3. Set `enabled` based on whether required config keys are present (look at `alpaca-adapter.ts` for the pattern)
4. Return `RawArticle[]` from `collect()`. Never throw — catch all errors and return `[]`.
5. Use `Throttle` from `src/shared/utils.ts` to rate-limit external calls
6. Add any new config variables to `src/config.ts` and document them in `docs/INSTALLATION.md`

## Adding an LLM Provider

1. Add config fields (`yourProviderApiKey`) to `src/config.ts`
2. Add a provider entry to `PROVIDER_DEFS` in `src/llm/registry.ts` with id, name, apiKey, defaultModel, baseUrl, timeoutMs
3. Add per-model pricing to `MODEL_PRICING` in `src/tracking/cost-tracker.ts` (input/output per 1M tokens in USD)
4. Test with `YOURPROVIDER_API_KEY=test npm run typecheck` — then manually with a real key

## Pull Request Process

1. Create a feature branch from `main`: `git checkout -b feat/your-feature`
2. Make your changes with clear, descriptive commits
3. Run `npm run typecheck` and confirm zero errors
4. Test manually: start with `./run-source-linux.sh`, trigger a sweep, verify dashboard behavior
5. Open a PR with a summary of what changed and why
6. PRs that add source adapters should include a note on rate limits and auth requirements

## Commit Messages

Use conventional commits: `feat:`, `fix:`, `refactor:`, `docs:`, `chore:`, `perf:`.

Examples:
- `feat: add Polygon.io financial news adapter`
- `fix: handle malformed JSON in LLM classify response`
- `refactor: extract digest topic counting into shared util`

## Reporting Bugs

Open an issue and include:
- What you expected to happen
- What actually happened (include console output if relevant)
- Steps to reproduce
- Node.js version (`node --version`) and OS
- Which LLM providers were configured (if classification/scoring related)
