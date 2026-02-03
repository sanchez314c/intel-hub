# Intel Hub — Tech Stack

## Runtime

| Technology | Version | Role |
|---|---|---|
| Node.js | >=20.0.0 | Runtime (required for native fetch, BigInt, ESM) |
| TypeScript | ^5.7.0 | Language — strict mode, ES2022 target, NodeNext modules |
| tsx | ^4.0.0 | TypeScript execution (no build step) |

## Web Layer

| Technology | Version | Role |
|---|---|---|
| Express | ^4.21.0 | HTTP server, REST API routing |
| ws | ^8.18.0 | WebSocket server (real-time dashboard updates) |

## Persistence

| Technology | Version | Role |
|---|---|---|
| better-sqlite3 | ^12.6.2 | SQLite driver — synchronous, WAL mode |
| SQLite | (bundled) | Database — 6 tables, 9 indexes |

## Configuration

| Technology | Version | Role |
|---|---|---|
| dotenv | ^16.4.0 | `.env` file loading |

## Frontend

| Technology | Version | Role |
|---|---|---|
| Vanilla JS | — | No framework, no bundler |
| JetBrains Mono | (CDN) | Monospace font for dashboard |

## LLM Providers (external APIs)

| Provider | Model | Endpoint |
|---|---|---|
| Groq | llama-3.3-70b-versatile | https://api.groq.com/openai/v1 |
| DeepSeek | deepseek-chat | https://api.deepseek.com |
| Z.AI (GLM) | glm-5 | https://api.z.ai/api/coding/paas/v4 |
| Mistral | mistral-large-latest | https://api.mistral.ai/v1 |

All use OpenAI-compatible `/chat/completions` endpoint with Bearer token auth.

## Data Sources (external APIs)

| Source | Auth | Notes |
|---|---|---|
| SearXNG | None | Self-hosted, default port 36694 |
| Hacker News | None | Algolia API, free |
| Reddit | None | Public JSON API |
| Twitter/X | None | Via SearXNG site: queries |
| RSS | None | Built-in XML/Atom parser |
| Alpaca Markets | API key pair | Financial news API |
| NewsAPI | API key | newsapi.org |

## Algorithms

| Algorithm | Used For | Location |
|---|---|---|
| FNV-1a 64-bit | Token hashing for SimHash | `src/shared/utils.ts` `fnv1a64()` |
| SimHash (64-bit) | Near-duplicate article detection | `src/shared/utils.ts` `simHash()` |
| Hamming distance | SimHash comparison | `src/shared/utils.ts` `hammingDistance()` |
| EMA (α=0.2) | Source latency smoothing | `src/sources/registry.ts` |
| Token pricing | LLM cost estimation | `src/tracking/cost-tracker.ts` |

## TypeScript Configuration

```json
{
  "target": "ES2022",
  "module": "NodeNext",
  "moduleResolution": "NodeNext",
  "strict": true,
  "esModuleInterop": true
}
```

`NodeNext` module resolution requires `.js` extensions on all relative imports. `ES2022` target enables native `BigInt` support (used in SimHash).

## Dev Dependencies

| Package | Purpose |
|---|---|
| @types/better-sqlite3 | Type definitions for better-sqlite3 |
| @types/express | Type definitions for Express |
| @types/node | Node.js type definitions |
| @types/ws | WebSocket type definitions |
