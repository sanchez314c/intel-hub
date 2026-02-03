# Intel Hub — Quick Start

Clone to running in 10 steps.

## Steps

**1. Clone the repo**
```bash
git clone https://github.com/sanchez314c/intel-hub.git
cd intel-hub
```

**2. Check Node.js version**
```bash
node --version   # must be 20+
```

**3. Install dependencies**
```bash
npm install
```

**4. Set at least one API key (optional but recommended)**
```bash
# Groq is free and fast — get a key at console.groq.com
echo 'GROQ_API_KEY=your_key_here' > .env
```

**5. Start the service**
```bash
./run-source-linux.sh
```

**6. Open the dashboard**
```
http://localhost:47391
```

**7. Wait for the first sweep**

The first collection sweep starts 3 seconds after startup. Watch the terminal for:
```
[sweep] ═══ Starting collection sweep ...
[sweep] Stage 1 COLLECT: X raw articles
[sweep] Stage 2 DEDUP: X unique
[sweep] Stage 3 CLASSIFY: X articles classified
[sweep] Stage 4 SCORE: X articles scored
[sweep] Stage 5 STORE: X articles persisted
[sweep] ═══ Sweep complete ═══
```

**8. Or trigger a sweep manually**
```bash
curl -X POST http://localhost:47391/api/collect
```

**9. Check what was collected**
```bash
curl http://localhost:47391/api/articles | python3 -m json.tool | head -40
```

**10. Generate a digest**
```bash
curl -X POST http://localhost:47391/api/digests/generate \
  -H 'Content-Type: application/json' \
  -d '{"type":"daily"}'
```

## That's it

The service now runs continuously, collecting every hour. Subsequent sweeps will deduplicate against what was already collected.

## Without Any API Keys

The system still works. Sources that need keys (Alpaca, NewsAPI) are disabled. LLM classification falls back to keyword matching. Everything else runs normally.

Free sources that always work without keys:
- Hacker News (Algolia API)
- Reddit (public JSON)
- RSS feeds (6 default feeds)

Free with SearXNG running locally:
- SearXNG web search
- Twitter/X (via SearXNG)
