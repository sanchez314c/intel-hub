// db/schema.ts — Schema definition and migration runner

import type Database from "better-sqlite3";

const TABLES = `
CREATE TABLE IF NOT EXISTS articles (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  snippet TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL,
  source_adapter TEXT NOT NULL,
  published_at TEXT,
  author TEXT,
  image_url TEXT,
  symbols TEXT,
  topics TEXT NOT NULL DEFAULT '[]',
  topic_confidence REAL DEFAULT 0,
  score REAL DEFAULT 0,
  score_reasoning TEXT DEFAULT '',
  fingerprint TEXT NOT NULL,
  dedup_key TEXT NOT NULL,
  collected_at TEXT NOT NULL,
  metadata TEXT
);

CREATE TABLE IF NOT EXISTS digests (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL CHECK(type IN ('daily', 'weekly', 'flash')),
  content TEXT NOT NULL,
  article_count INTEGER NOT NULL DEFAULT 0,
  top_topics TEXT NOT NULL DEFAULT '[]',
  generated_at TEXT NOT NULL,
  period_start TEXT NOT NULL,
  period_end TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sources (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  last_success TEXT,
  last_error TEXT,
  success_count INTEGER NOT NULL DEFAULT 0,
  error_count INTEGER NOT NULL DEFAULT 0,
  avg_latency_ms REAL NOT NULL DEFAULT 0,
  enabled INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS topics (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  color TEXT NOT NULL,
  keywords TEXT NOT NULL DEFAULT '[]',
  enabled INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS collection_jobs (
  id TEXT PRIMARY KEY,
  started_at TEXT NOT NULL,
  completed_at TEXT,
  articles_collected INTEGER NOT NULL DEFAULT 0,
  articles_deduplicated INTEGER NOT NULL DEFAULT 0,
  articles_classified INTEGER NOT NULL DEFAULT 0,
  articles_scored INTEGER NOT NULL DEFAULT 0,
  llm_cost_usd REAL NOT NULL DEFAULT 0,
  errors TEXT NOT NULL DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS llm_costs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  provider_id TEXT NOT NULL,
  model_id TEXT NOT NULL,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  cost_usd REAL NOT NULL DEFAULT 0,
  request_type TEXT NOT NULL DEFAULT 'classify',
  timestamp TEXT NOT NULL
);
`;

const INDEXES = `
CREATE INDEX IF NOT EXISTS idx_articles_collected_at ON articles(collected_at);
CREATE INDEX IF NOT EXISTS idx_articles_score ON articles(score DESC);
CREATE INDEX IF NOT EXISTS idx_articles_fingerprint ON articles(fingerprint);
CREATE INDEX IF NOT EXISTS idx_articles_dedup_key ON articles(dedup_key);
CREATE INDEX IF NOT EXISTS idx_articles_topics ON articles(topics);
CREATE INDEX IF NOT EXISTS idx_digests_type ON digests(type);
CREATE INDEX IF NOT EXISTS idx_digests_generated_at ON digests(generated_at DESC);
CREATE INDEX IF NOT EXISTS idx_collection_jobs_started ON collection_jobs(started_at DESC);
CREATE INDEX IF NOT EXISTS idx_llm_costs_timestamp ON llm_costs(timestamp);
`;

export function runMigrations(db: Database.Database): void {
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("synchronous = NORMAL"); // Safe with WAL, faster than FULL

  db.exec(TABLES);
  db.exec(INDEXES);
}
