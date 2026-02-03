# Intel Hub — Installation

## Prerequisites

- Node.js 20+ (`node --version` to check)
- npm (comes with Node.js)
- Optional: SearXNG instance on port 36694 (for web search + Twitter/X adapter)
- Optional: At least one LLM API key (system runs without LLMs using keyword fallback)

## Setup

```bash
git clone https://github.com/sanchez314c/intel-hub.git
cd intel-hub
npm install
```

## API Keys

Set any keys you have. The system works without all of them — missing adapters are disabled, missing LLM providers are skipped.

**Option 1 — .env file (project-local):**
```bash
cp .env.example .env   # if example exists, otherwise create it
# Edit .env with your keys
```

**Option 2 — ~/.api-keys (global, loaded by run-source-linux.sh):**
```bash
echo 'export GROQ_API_KEY=your_key_here' >> ~/.api-keys
echo 'export DEEPSEEK_API_KEY=your_key_here' >> ~/.api-keys
echo 'export ZAI_API_KEY=your_key_here' >> ~/.api-keys
echo 'export MISTRAL_API_KEY=your_key_here' >> ~/.api-keys
echo 'export ALPACA_API_KEY_ID=your_id' >> ~/.api-keys
echo 'export ALPACA_API_SECRET_KEY=your_secret' >> ~/.api-keys
echo 'export NEWSAPI_KEY=your_key' >> ~/.api-keys
```

## LLM Provider Keys

| Provider | Env Var | Model Used | Cost |
|---|---|---|---|
| Groq | `GROQ_API_KEY` | llama-3.3-70b-versatile | ~$0.59/M input tokens |
| DeepSeek | `DEEPSEEK_API_KEY` | deepseek-chat | ~$0.14/M input tokens |
| Z.AI (GLM) | `ZAI_API_KEY` | glm-5 | flat-rate subscription ($0 tracked) |
| Mistral | `MISTRAL_API_KEY` | mistral-large-latest | ~$2.00/M input tokens |

## Data Source Keys

| Source | Env Vars Required | Notes |
|---|---|---|
| SearXNG | none (requires running instance) | `SEARXNG_URL` default: `http://localhost:36694` |
| Hacker News | none | Free Algolia API, always enabled |
| Reddit | none | Public JSON API, always enabled |
| Twitter/X | none | Routes through SearXNG |
| RSS | none | 6 default feeds, configurable via `RSS_FEEDS` |
| Alpaca Markets | `ALPACA_API_KEY_ID` + `ALPACA_API_SECRET_KEY` | Financial news |
| NewsAPI | `NEWSAPI_KEY` | Top headlines + topic queries |

## Verification

```bash
./run-source-linux.sh
```

The script will:
1. Kill any stale processes on the configured port
2. Check Node.js version
3. Install npm dependencies if `node_modules` is missing
4. Check SearXNG reachability
5. Report detected API keys
6. Start the service

Open `http://localhost:47391` — you should see the dashboard. The first sweep runs 3 seconds after startup.

## Custom Port

```bash
WEB_PORT=8080 ./run-source-linux.sh
# or in .env:
WEB_PORT=8080
```

## Custom Database Path

```bash
INTEL_DB_PATH=/data/intel-hub.db ./run-source-linux.sh
```

The `data/` directory is created automatically on first run.
