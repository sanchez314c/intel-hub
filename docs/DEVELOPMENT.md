# Intel Hub — Development

## Dev Environment

```bash
git clone https://github.com/sanchez314c/intel-hub.git
cd intel-hub
npm install
npm run dev    # watch mode — auto-restarts on file changes
```

Dashboard: `http://localhost:47391`

## Commands

| Command | What it does |
|---|---|
| `./run-source-linux.sh` | Production start: cleanup → verify → launch |
| `npm start` | Direct: `tsx src/index.ts` |
| `npm run dev` | Watch mode: `tsx watch src/index.ts` |
| `npm run typecheck` | Type check only, no emit, no restart |

## No Build Step

This project has no compilation step. `tsx` runs `.ts` files directly via Node.js. The `tsconfig.json` `outDir: "dist"` is only used if you run `tsc` manually — don't. Use `tsx`.

## TypeScript Config Notes

- Module system: `NodeNext` — ESM with `.js` extensions in imports (even for `.ts` source files)
- Target: `ES2022` — supports `BigInt` natively (used in SimHash)
- Strict mode: on
- `resolveJsonModule`: on (not currently used but available)

## Adding a Source Adapter

1. Create `src/sources/yoursource-adapter.ts`
2. Implement `SourceAdapter` interface:

```typescript
import type { SourceAdapter } from "./types.js";
import type { RawArticle } from "../shared/types.js";

export class YourSourceAdapter implements SourceAdapter {
  readonly id = "yoursource";
  readonly name = "Your Source";
  readonly enabled: boolean;

  constructor() {
    this.enabled = true; // or check env var
  }

  async collect(): Promise<RawArticle[]> {
    // fetch and return articles
  }
}
```

3. Register in `src/sources/registry.ts` constructor:
```typescript
import { YourSourceAdapter } from "./yoursource-adapter.js";
// inside constructor:
this.register(new YourSourceAdapter());
```

## Adding a Topic Category

1. Add the string literal to `TopicCategory` union in `src/shared/types.ts`
2. Add keywords to the `keywordMap` in `src/pipeline/classifier.ts`
3. Add a seed entry in `src/db/repositories.ts` `seedTopics()`

## Modifying LLM Prompts

All prompts are in `src/llm/prompts.ts`. The classification prompt returns a JSON array of `{ index, topics[], confidence }`. The scoring prompt returns a JSON array of `{ index, score, reasoning }`. Keep the index field — it's how the batcher maps results back to articles.

## Environment for Development

Copy `.env.example` to `.env` (or create `.env` directly). At minimum, set one LLM key to test classification and scoring. Without any LLM key, the system uses keyword matching and heuristic scoring.

## Type Checking

Run before any commit:
```bash
npm run typecheck
```

This catches import path issues, missing properties, and type mismatches without starting the server.

## Logs

All log output goes to stdout. Log prefix convention:
- `[engine]` — engine lifecycle
- `[scheduler]` — sweep timing
- `[sweep]` — pipeline stage progress
- `[sources]` — adapter collection results
- `[dedup]` — deduplication stats
- `[classify]` — classification results
- `[score]` — scoring results
- `[synthesizer]` — digest generation
- `[llm]` — provider calls and fallback
- `[cost]` — token costs per request
- `[server]` — HTTP server startup
- `[shutdown]` — SIGINT/SIGTERM handling

## SQLite Inspection

```bash
sqlite3 data/intel-hub.db
.tables
SELECT count(*) FROM articles;
SELECT id, title, score, topics FROM articles ORDER BY score DESC LIMIT 10;
SELECT * FROM collection_jobs ORDER BY started_at DESC LIMIT 5;
SELECT provider_id, sum(cost_usd) FROM llm_costs GROUP BY provider_id;
```
