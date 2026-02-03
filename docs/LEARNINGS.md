# Intel Hub — Learnings & Gotchas

Discoveries made during development that aren't obvious from the code.

## GLM / Z.AI Requires `stream: false`

GLM's API hangs or returns an error if `stream` is not explicitly set to `false` in the request body. The OpenAI SDK handles this automatically, but raw `fetch()` calls do not. Hardcoded in `src/llm/registry.ts`:

```typescript
if (provider.id === "glm") {
  body.stream = false;
}
```

## DeepSeek Reasoning Models Emit `<think>` Blocks

DeepSeek's reasoning variants emit a `<think>...</think>` block before their actual response. When using JSON mode, the JSON is in the content AFTER the think block. The `<think>` stripper runs in two places: `registry.ts` (strips from raw content before returning) and `parseJsonSafe()` (secondary protection).

If DeepSeek changes its format and JSON parsing breaks, check if the `<think>` block structure changed.

## NodeNext Module Resolution Requires `.js` Extensions

With `"moduleResolution": "NodeNext"` and `"type": "module"`, TypeScript requires `.js` extensions on relative imports even though the source files are `.ts`. `tsx` handles the mapping at runtime. If you forget the extension, `tsx` throws `ERR_MODULE_NOT_FOUND`.

Always write:
```typescript
import { foo } from "./bar.js";   // correct
import { foo } from "./bar";      // breaks
import { foo } from "./bar.ts";   // also breaks
```

## SimHash Uses 64-bit FNV-1a (BigInt)

Standard JavaScript numbers are 64-bit floats — they can't represent 64-bit integers without precision loss. The SimHash implementation uses JavaScript's native `BigInt` for the FNV-1a hash and all bitwise operations. This is why the target is ES2022 (BigInt support) and not ES2020 or lower.

## SQLite WAL Mode Is Not Optional

Without WAL mode, SQLite takes a write lock for every INSERT, blocking concurrent reads. The dashboard does frequent reads while sweeps are writing. WAL mode allows reads and writes to proceed concurrently. Set via pragma in `src/db/schema.ts`:

```typescript
db.pragma("journal_mode = WAL");
```

## `Promise.allSettled` for Source Collection

Sources use `Promise.allSettled()` not `Promise.all()`. This is intentional — one failing source should never block or crash the collection pipeline. The health tracker records errors per-adapter. If you change this to `Promise.all()`, a single network timeout will kill the entire sweep.

## Batch Size Matters for LLM Classification

The LLM classify prompt sends 30 articles per call. Too many and the LLM truncates or drops items from the response JSON. Too few and costs increase due to per-request overhead. The batch index (`{ index: 0, title: ..., snippet: ... }`) is the mechanism for mapping responses back to the original articles — if an article's index is missing from the response, the classifier falls back to keyword matching for that article.

## DataCache Is Not Wired to Source Adapters (Yet)

`src/cache/data-cache.ts` exists and exports a ready-to-use TTL cache with request coalescing. It was built for the case where multiple sweep stages might request the same external data. Currently, source adapters don't use it — each sweep re-fetches everything. This is fine for hourly sweeps but would be a problem at higher frequencies.

## Flash Digest Auto-Trigger Is Logged But Not Implemented

In `src/pipeline/orchestrator.ts`, the code detects flash-worthy articles (score >= threshold) and logs the count, but does NOT call `generateDigest("flash")` automatically. This is a known gap. Flash digests only generate on-demand via `POST /api/digests/generate`.

## EMA Latency on Source Health

Source health uses exponential moving average for latency: `0.8 * old + 0.2 * new`. This means one slow request doesn't spike the displayed latency. But it also means a consistently slow adapter takes many requests to show the true latency. The weight is hardcoded in `src/sources/registry.ts`.

## `parseJsonSafe` Has Three Recovery Strategies

When LLMs return malformed or wrapped JSON, `parseJsonSafe()` tries:
1. Direct `JSON.parse()` after stripping markdown fences and `<think>` blocks
2. Regex extract of the outermost `[...]` array
3. Regex extract of the outermost `{...}` object

This handles the most common LLM failure modes: prefixing JSON with text, wrapping in backticks, mixing reasoning text with JSON output.

## `run-source-linux.sh` Sources `~/.api-keys`

The startup script loads `~/.api-keys` with `set -a` (auto-export all variables). This is why keys defined in `~/.api-keys` as plain `VAR=value` lines work — `set -a` exports them all. If your key file uses `export VAR=value`, that's fine too.
