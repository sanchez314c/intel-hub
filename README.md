> **IN PROGRESS. USE AT YOUR OWN RISK.**
> This project is unfinished and changes without notice.

# Intel Hub

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-20%2B-green)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-blue)](https://www.typescriptlang.org/)

Autonomous intelligence gathering toolset that discovers, classifies, scores, and synthesizes current events across AI, tech, finance, and geopolitics.

Intel Hub runs a continuous scheduled loop: it pulls articles from 7 source adapters, deduplicates them using SimHash fingerprinting, classifies them into 8 topic categories via an LLM fallback chain, scores them 1-10 for significance, persists everything to SQLite, and streams real-time updates to a dark-neon dashboard over WebSocket.

## What It Does

- **Collects** from SearXNG, Hacker News, Reddit, X/Twitter (via SearXNG), RSS feeds, Alpaca Markets, and NewsAPI
- **Deduplicates** using URL normalization and SimHash (FNV-1a 64-bit, Hamming distance threshold of 8)
- **Classifies** into 8 topics: AI/ML, Finance, Crypto, Geopolitics, Tech Business, Science, Regulatory, Viral/Social
- **Scores** articles 1-10 for significance using batched LLM calls with heuristic fallback
- **Generates** daily, weekly, and flash alert digests (LLM-powered or basic text)
- **Tracks** per-provider LLM costs with token-level granularity persisted to SQLite
- **Streams** all events to the browser in real time via WebSocket

## Quick Start

```bash
git clone https://github.com/sanchez314c/intel-hub.git
cd intel-hub
npm install
./run-source-linux.sh
# Dashboard: http://localhost:47391
```

Requires Node.js 20+. SearXNG on port 36694 is optional but recommended for full source coverage.

## LLM Fallback Chain

Groq -> DeepSeek -> GLM (Z.AI) -> Mistral

Set any combination of API keys via environment variables or `~/.api-keys`. If none are configured, classification and scoring fall back to keyword matching and heuristic rules — the system runs without any LLM configured.

## API Endpoints

| Endpoint | Method | Description |
|---|---|---|
| `/api/articles` | GET | Paginated articles, filterable by `topics` query param |
| `/api/articles/trending` | GET | Top articles by score in the last 24h |
| `/api/digests` | GET | Recent digests, filterable by `type` (daily/weekly/flash) |
| `/api/digests/generate` | POST | Generate a digest on demand (body: `{"type":"daily"}`) |
| `/api/collect` | POST | Trigger a manual collection sweep |
| `/api/sources` | GET | Source adapter health status |
| `/api/stats` | GET | Pipeline stats (24h articles, dedup ratio, LLM cost, top topics) |
| `/api/costs` | GET | LLM cost breakdown by provider and model |
| `/api/jobs` | GET | Recent collection job history |
| `/api/providers` | GET | Configured LLM providers and their enabled status |
| `/api/state` | GET | Full engine state |

## Tech Stack

- TypeScript 5.7 (ES2022, ESM) with tsx runtime — no build step required
- Express 4 + ws WebSocket for the web layer
- better-sqlite3 with WAL mode for persistence
- Zero-dependency frontend (vanilla JS, JetBrains Mono, dark neon theme)

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `WEB_PORT` | `47391` | Dashboard port |
| `SEARXNG_URL` | `http://localhost:36694` | SearXNG instance URL |
| `GROQ_API_KEY` | — | Groq API key (llama-3.3-70b-versatile) |
| `DEEPSEEK_API_KEY` | — | DeepSeek API key (deepseek-chat) |
| `ZAI_API_KEY` | — | Z.AI/GLM API key (glm-5) |
| `MISTRAL_API_KEY` | — | Mistral API key (mistral-large-latest) |
| `ALPACA_API_KEY_ID` | — | Alpaca Markets key ID |
| `ALPACA_API_SECRET_KEY` | — | Alpaca Markets secret |
| `NEWSAPI_KEY` | — | NewsAPI.org key |
| `SWEEP_INTERVAL_MS` | `3600000` | Collection interval (1 hour) |
| `FLASH_SCORE_THRESHOLD` | `9` | Minimum score to trigger flash digest |

## Author

J. Michaels ([@sanchez314c](https://github.com/sanchez314c))

## License

MIT — Copyright (c) 2025 Jason Paul Michaels
