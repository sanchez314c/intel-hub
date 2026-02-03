# Intel Hub — Troubleshooting

## Startup Issues

### "Node.js not found" or version error
```
[ERROR] Node.js not found. Install Node.js 20+.
```
Install Node.js 20+: `nvm install 20` or via your package manager.

### `better-sqlite3` fails to install
```
node-pre-gyp install --fallback-to-build
gyp ERR! build error
```
Install build tools:
```bash
sudo apt-get install build-essential python3
npm install
```

### Port already in use
```
Error: listen EADDRINUSE: address already in use :::47391
```
The `run-source-linux.sh` script kills stale processes automatically. If running manually:
```bash
lsof -ti :47391 | xargs kill -9
```
Or use a different port: `WEB_PORT=8080 npm start`

## LLM Issues

### "No LLM providers configured!"
```
[llm] WARNING: No LLM providers configured! Classification and scoring will be disabled.
```
This is a warning, not an error. The system runs with keyword fallback. Set at least one API key to enable LLM classification.

### All LLM providers failing
```
[classify] LLM error, falling back to keywords: All LLM providers failed: groq: ...; deepseek: ...
```
- Check API keys are set and valid
- Check network connectivity to provider endpoints
- Groq rate limits: check dashboard at console.groq.com
- DeepSeek: service may be under maintenance
- GLM: ensure `stream: false` is in the request (already handled in `registry.ts`)

### DeepSeek returns garbage JSON
DeepSeek reasoning models emit `<think>...</think>` blocks before the JSON output. These are stripped in `parseJsonSafe()` and in `registry.ts`. If you're seeing parse failures, check if the response format changed.

### GLM / Z.AI returns 400 or 422
GLM requires `stream: false` explicitly. This is set in `registry.ts` line 111. If you see this after modifying the LLM registry, ensure you kept `body.stream = false` for the GLM provider.

## Source Adapter Issues

### SearXNG not reachable
```
[WARN] SearXNG not reachable — web search will be unavailable
```
SearXNG is optional. Without it, the `searxng` and `twitter` adapters are disabled. The other 5 adapters still run. To enable: start a SearXNG instance on port 36694 or set `SEARXNG_URL` to your instance.

### Reddit adapter getting 429
Reddit's public JSON API rate-limits aggressively. The `reddit-adapter.ts` uses a 500ms delay between subreddit requests. If you're still hitting limits, increase `SWEEP_INTERVAL_MS` to reduce sweep frequency.

### Alpaca adapter returning no articles
Check that both `ALPACA_API_KEY_ID` and `ALPACA_API_SECRET_KEY` are set. The adapter is disabled if either is missing.

### RSS adapter: "Failed to parse feed"
The RSS adapter has a built-in XML/Atom parser (no external deps). Malformed feeds or non-standard formats may fail. Check the feed URL returns valid XML. Remove broken feeds from `RSS_FEEDS`.

## Database Issues

### "database is locked"
SQLite WAL mode reduces but doesn't eliminate lock contention. This can happen if two processes have the DB open simultaneously. Ensure only one instance is running.

### DB file not found / not created
The `data/` directory is created automatically on first run. If `INTEL_DB_PATH` is set, ensure the parent directory exists and is writable.

### Articles not appearing
- Check `GET /api/jobs` for recent sweep results and error counts
- Check `GET /api/sources` for adapter health and error messages
- Check stdout logs for `[sweep]` stage counts
- Verify at least one source adapter is enabled

## Dashboard Issues

### Dashboard shows "Connecting..." indefinitely
WebSocket connection failed. Check:
- Service is running: `curl http://localhost:47391/api/state`
- Port is correct (default 47391)
- If behind a reverse proxy, ensure WebSocket upgrade headers are forwarded

### Articles not updating in real time
WebSocket may have disconnected. The dashboard should reconnect automatically. Check browser console for WebSocket errors.

### Stats show 0 articles
Stats are based on the last 24 hours. If the service just started, run a manual sweep:
```bash
curl -X POST http://localhost:47391/api/collect
```

## Sweep Issues

### Sweep returns 409
```json
{ "error": "Sweep already in progress" }
```
A sweep is running. Wait for it to complete. Check `GET /api/state` for `sweepInProgress` status.

### Sweep completes but 0 articles scored
This means all articles collected were duplicates. Normal behavior if running sweeps more frequently than content changes. Check `articlesCollected` vs `articlesDeduplicated` in the job record.
