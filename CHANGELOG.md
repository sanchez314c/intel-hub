# Changelog

All notable changes to Intel Hub are documented here.

## [1.0.2] — 2026-03-14

### Changed
- Applied Neo-Noir Glass Monitor design system to web dashboard
- Replaced JetBrains Mono with Inter font stack (system-ui fallback)
- Replaced all neon-terminal color tokens with structured Neo-Noir design tokens: `--bg-base`, `--bg-surface`, `--bg-card`, `--glass-bg`, `--glass-border`, `--teal-*`, `--text-heading/primary/secondary/muted`, `--shadow-card`, `--shadow-card-hover`
- Article cards: glass gradient backgrounds, inner `::before` highlight, 2-layer shadow, hover lift + shadow escalation
- Stat cards: glass gradient with left accent, inner highlight, hover lift
- Header: gradient fade + teal top-edge shimmer line
- Sidebar: dark gradient background, teal active state on topic filters, uppercase section labels
- Sweep badge: animated glow dot indicator for status
- Buttons: primary = teal gradient with glow, secondary = glass border
- Status dots: green/red/amber with ring + glow for online/error/disabled states
- View tabs: teal glow on active state
- Digest viewer: glass card with teal highlight line
- Toasts: layered glass with left-border type indicator
- Scrollbars: invisible at rest, subtle white on hover
- No rainbow gradient strip (per design system spec)

## [1.0.1] — 2026-03-14

### Security
- Moved NewsAPI key from URL query params to `X-Api-Key` header (prevents key leakage in logs/proxies)
- Fixed XSS in digest list render — replaced `innerHTML` onclick attribute injection with DOM `addEventListener`
- Fixed XSS in `markdownToHtml` — escape input before processing; restrict link hrefs to http/https only

### Fixed
- `dedupRatio` metric now correctly reflects actual dedup rate from job history (was always 0.5)
- Scheduler weekly digest day detection now uses proper ET timezone date (was using local TZ `getDay()`)
- Weekly digest dedup key now uses correct year + week-of-year (was broken `Math.ceil(date/7)`)
- Flash digests now auto-generated when high-score articles are detected during sweep
- SPA fallback no longer intercepts `/api/*` 404s (returns JSON error instead of HTML)
- Graceful shutdown now terminates WebSocket clients and closes HTTP server
- Added WebSocket client error handler (prevented potential unhandled exception crashes)
- Added HTTP server error handler with clear `EADDRINUSE` messaging
- Validated `/api/digests/generate` `type` param (returns 400 on invalid input)
- Validated topic filter values against known set before building LIKE queries
- `offset` query param clamped to >= 0; `limit` clamped to >= 1

### Improved
- LLM request type now passed through correctly to cost tracker (`"digest"` vs `"classify"` vs `"score"`)
- Error swallowing in HackerNews, Reddit, NewsAPI adapters replaced with `console.warn` logging
- Added `PRAGMA synchronous = NORMAL` for better WAL mode performance
- Consolidated duplicate imports across `engine.ts`, `server.ts`

## [1.0.0] — 2026-02-16

Initial release.

### Added

**Source Adapters (7 total)**
- SearXNG adapter — runs 10 topic-keyed queries in parallel (free, requires self-hosted instance on port 36694)
- Hacker News adapter — front page + 5 search queries via Algolia API (no auth)
- Reddit adapter — 7 subreddits via public JSON API, sequential with 500ms delay
- X/Twitter adapter — SearXNG `site:x.com` queries, filters to x.com/twitter.com URLs
- RSS adapter — built-in XML/Atom parser (no external deps), 6 default feeds configurable via `RSS_FEEDS` env
- Alpaca Markets adapter — financial news API, requires `ALPACA_API_KEY_ID` + `ALPACA_API_SECRET_KEY`
- NewsAPI adapter — top headlines + 4 topic queries, requires `NEWSAPI_KEY`

**5-Stage Processing Pipeline**
- Stage 1: Parallel collect from all enabled source adapters
- Stage 2: Dedup via URL normalization (strips UTM params) + SimHash (FNV-1a 64-bit, Hamming distance < 8) with DB check
- Stage 3: Batched LLM classification into 8 topic categories (batch size: 30, temp: 0.2)
- Stage 4: Batched LLM significance scoring 1-10 (temp: 0.1)
- Stage 5: SQLite persist + WebSocket broadcast

**LLM Integration**
- Groq (llama-3.3-70b-versatile), DeepSeek (deepseek-chat), GLM/Z.AI (glm-5), Mistral (mistral-large-latest)
- Automatic fallback chain — tries each provider in order, continues on error
- `<think>` block stripping for DeepSeek reasoning output
- JSON mode with markdown fence stripping and partial-JSON recovery

**8 Topic Categories with Keyword Fallback**
- `ai_ml`, `finance`, `crypto`, `geopolitics`, `tech_business`, `science`, `regulatory`, `viral_social`
- Full keyword maps for zero-LLM operation

**Digest Generation**
- Daily digest at 6 AM ET (configurable via `DAILY_DIGEST_HOUR`)
- Weekly digest every Sunday at digest hour
- Flash digest for articles scoring >= 9 (configurable via `FLASH_SCORE_THRESHOLD`)
- On-demand via `POST /api/digests/generate`
- LLM-powered or basic markdown fallback

**SQLite Persistence (6 tables)**
- `articles` — all scored articles with fingerprint, dedup key, topic JSON, score
- `digests` — generated digests with period metadata
- `sources` — source health records (success/error counts, avg latency EMA)
- `topics` — topic category config with color and keywords
- `collection_jobs` — per-sweep job records with stage counts and LLM cost
- `llm_costs` — per-request cost records with token counts

**Scheduler**
- Hourly sweeps (configurable via `SWEEP_INTERVAL_MS`)
- Digest check every 5 minutes
- Initial sweep 3 seconds after startup
- Concurrent sweep guard (`isSweeping()` lock)

**Web Dashboard**
- Dark neon theme (JetBrains Mono), real-time WebSocket updates
- Article feed with score badges (color-coded 1-10), topic pills, source badges
- Topic filter sidebar
- Source health indicators with latency and error counts
- Digest viewer with markdown rendering
- Stats ribbon (24h articles, dedup ratio, LLM cost, top topic)
- Manual sweep trigger and digest generation buttons

**REST API (11 endpoints)**
- `/api/state`, `/api/articles`, `/api/articles/trending`, `/api/digests`, `/api/digests/generate`
- `/api/collect`, `/api/sources`, `/api/stats`, `/api/costs`, `/api/jobs`, `/api/providers`

**Infrastructure**
- `DataCache` — TTL cache with request coalescing (inflight dedup)
- `Throttle` class — concurrency limiter with min-delay enforcement (EMA latency tracking)
- `TypedEventEmitter` — typed event bus with 13 event types
- `parseJsonSafe` — JSON recovery from LLM output (markdown fences, `<think>` blocks, partial arrays)
- `run-source-linux.sh` — startup script with stale process cleanup, dependency check, key detection

---

## [1.1.0] — 2026-03-14

### Changed

**Documentation**
- Full 27-file documentation standard applied
- Added: `CLAUDE.md`, `AGENTS.md`, `VERSION_MAP.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`
- Added: `docs/ARCHITECTURE.md`, `docs/API.md`, `docs/INSTALLATION.md`, `docs/DEVELOPMENT.md`
- Added: `docs/BUILD_COMPILE.md`, `docs/DEPLOYMENT.md`, `docs/FAQ.md`, `docs/TROUBLESHOOTING.md`
- Added: `docs/TECHSTACK.md`, `docs/WORKFLOW.md`, `docs/QUICK_START.md`, `docs/LEARNINGS.md`
- Added: `docs/PRD.md`, `docs/TODO.md`, `docs/README.md`
- Added: `.github/ISSUE_TEMPLATE/bug_report.md`, `.github/ISSUE_TEMPLATE/feature_request.md`
- Added: `.github/PULL_REQUEST_TEMPLATE.md`
- Updated `CONTRIBUTING.md` and `README.md` with expanded detail
