# Intel Hub — API Reference

Base URL: `http://localhost:47391`

## REST Endpoints

### GET /api/articles

Paginated article feed, filterable by topic.

Query params:
- `limit` — max results, default 50, max 200
- `offset` — pagination offset, default 0
- `topics` — comma-separated topic filter, e.g. `ai_ml,finance`

Response:
```json
{
  "articles": [ScoredArticle],
  "count": 50,
  "offset": 0,
  "limit": 50
}
```

### GET /api/articles/trending

Top articles by score in the last 24h.

Query params:
- `limit` — max results, default 20, max 100

Response:
```json
{ "articles": [ScoredArticle] }
```

### GET /api/digests

Recent digests, filterable by type.

Query params:
- `type` — `daily` | `weekly` | `flash`
- `limit` — default 20, max 50

Response:
```json
{ "digests": [Digest] }
```

### POST /api/digests/generate

Generate a digest on demand.

Body:
```json
{ "type": "daily" }
```

`type` accepts: `daily`, `weekly`, `flash`

Response:
```json
{ "digest": Digest }
```

Returns `{ "error": "No articles available for digest" }` if no articles found for the period.

### POST /api/collect

Trigger a manual collection sweep. Returns 409 if a sweep is already running.

Response:
```json
{ "job": CollectionJob }
```

### GET /api/sources

Source adapter health status.

Response:
```json
{
  "sources": [
    {
      "id": "searxng",
      "name": "SearXNG",
      "lastSuccess": "2026-03-14T12:00:00.000Z",
      "lastError": null,
      "successCount": 42,
      "errorCount": 0,
      "avgLatencyMs": 850,
      "enabled": true
    }
  ]
}
```

### GET /api/stats

Pipeline stats for the last 24h.

Response:
```json
{
  "totalArticles24h": 187,
  "dedupRatio": 0.43,
  "llmCost24h": 0.0012,
  "topTopics": [
    { "topic": "ai_ml", "count": 64 }
  ],
  "sourceHealth": [SourceHealth],
  "lastSweepAt": "2026-03-14T12:00:00.000Z"
}
```

### GET /api/costs

LLM cost breakdown.

Response:
```json
{
  "total": 0.0045,
  "byProvider": [
    { "provider_id": "groq", "model_id": "llama-3.3-70b-versatile", "total_cost": 0.0045 }
  ]
}
```

### GET /api/jobs

Recent collection job history.

Query params:
- `limit` — default 20, max 50

Response:
```json
{
  "jobs": [
    {
      "id": "abc123",
      "startedAt": "2026-03-14T12:00:00.000Z",
      "completedAt": "2026-03-14T12:01:23.000Z",
      "articlesCollected": 245,
      "articlesDeduplicated": 89,
      "articlesClassified": 156,
      "articlesScored": 156,
      "llmCostUsd": 0.0003,
      "errors": []
    }
  ]
}
```

### GET /api/providers

Configured LLM providers and their enabled status.

Response:
```json
{
  "providers": [
    { "id": "groq", "name": "Groq", "model": "llama-3.3-70b-versatile", "enabled": true },
    { "id": "deepseek", "name": "DeepSeek", "model": "deepseek-chat", "enabled": false }
  ]
}
```

### GET /api/state

Full engine state.

Response: `EngineState` object including `running`, `sweepInProgress`, `lastSweepAt`, `nextSweepAt`, `totalArticles`, `totalDigests`, and full `stats`.

## WebSocket Protocol

Connect to: `ws://localhost:47391`

On connection, the server immediately sends:
```json
{ "type": "state", "data": EngineState }
```

Subsequent events pushed by the server:

| type | data |
|---|---|
| `article:new` | ScoredArticle |
| `article:batch` | ScoredArticle[] |
| `digest:generated` | Digest |
| `sweep:started` | `{ jobId: string }` |
| `sweep:progress` | `{ jobId: string, phase: string, count: number }` |
| `sweep:completed` | CollectionJob |
| `sweep:error` | `{ jobId: string, error: string }` |
| `source:health` | SourceHealth |
| `stats:update` | PipelineStats |
| `cost:update` | `{ providerId, modelId, costUsd, totalCostUsd }` |

## Core Types

```typescript
type TopicCategory = "ai_ml" | "finance" | "crypto" | "geopolitics" | "tech_business" | "science" | "regulatory" | "viral_social";

interface ScoredArticle {
  id: string;
  title: string;
  url: string;
  snippet: string;
  source: string;
  sourceAdapter: string;
  publishedAt?: string;
  author?: string;
  imageUrl?: string;
  symbols?: string[];
  topics: TopicCategory[];
  topicConfidence: number;
  score: number;           // 1-10
  scoreReasoning: string;
  fingerprint: string;     // 16-char hex SimHash
  collectedAt: string;     // ISO8601
  dedupKey: string;        // normalized URL
}

interface Digest {
  id: string;
  type: "daily" | "weekly" | "flash";
  content: string;         // markdown
  articleCount: number;
  topTopics: TopicCategory[];
  generatedAt: string;
  periodStart: string;
  periodEnd: string;
}
```
