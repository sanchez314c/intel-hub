# Intel Hub — Version Map

## Active Version

**v1.1.0** — 2026-03-14

## Version History

| Version | Date | Description |
|---|---|---|
| 1.0.0 | 2026-02-16 | Initial release — full pipeline, 7 sources, 11 API endpoints, dark-neon dashboard |
| 1.1.0 | 2026-03-14 | Documentation standard applied (27 files) |
| 1.1.1 | 2026-03-14 | Compliance audit: author, repo metadata, run scripts, .gitignore, .editorconfig, .nvmrc, directory scaffolding |

## v1.0.0 Feature Set

- 7 source adapters: SearXNG, Hacker News, Reddit, Twitter (via SearXNG), RSS, Alpaca Markets, NewsAPI
- 5-stage pipeline: COLLECT → DEDUP → CLASSIFY → SCORE → STORE+BROADCAST
- SimHash dedup: FNV-1a 64-bit, Hamming distance threshold of 8
- LLM fallback chain: Groq (llama-3.3-70b-versatile) → DeepSeek (deepseek-chat) → GLM (glm-5) → Mistral (mistral-large-latest)
- 8 topic categories: ai_ml, finance, crypto, geopolitics, tech_business, science, regulatory, viral_social
- 3 digest types: daily (6 AM ET), weekly (Sunday), flash (score >= 9)
- SQLite persistence: 6 tables, WAL mode, 9 indexes
- 11 REST API endpoints
- Real-time WebSocket dashboard
- Per-provider LLM cost tracking with token-level granularity

## v1.1.0 Changes

Documentation only — no code changes. 27-file documentation standard applied including this file, `CLAUDE.md`, `AGENTS.md`, and the full `docs/` suite.

## Archive

No archived versions. See `archive/` directory in project root.

## Dependency Versions

| Package | Version |
|---|---|
| typescript | ^5.7.0 |
| tsx | ^4.0.0 |
| express | ^4.21.0 |
| ws | ^8.18.0 |
| better-sqlite3 | ^12.6.2 |
| dotenv | ^16.4.0 |
| Node.js (required) | >=20.0.0 |
