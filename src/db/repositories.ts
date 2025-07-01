// db/repositories.ts — Data access layer for all 6 tables

import { db, withTransaction } from "./database.js";
import { generateId } from "../shared/utils.js";
import type { ScoredArticle, Digest, SourceHealth, CollectionJob, TopicCategory, TopicConfig } from "../shared/types.js";

// ═══ Articles Repository ═══

export const articlesRepo = {
  insert(article: ScoredArticle): void {
    db.prepare(`
      INSERT OR IGNORE INTO articles (id, title, url, snippet, source, source_adapter, published_at, author, image_url, symbols, topics, topic_confidence, score, score_reasoning, fingerprint, dedup_key, collected_at, metadata)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      article.id, article.title, article.url, article.snippet, article.source, article.sourceAdapter,
      article.publishedAt || null, article.author || null, article.imageUrl || null,
      article.symbols ? JSON.stringify(article.symbols) : null,
      JSON.stringify(article.topics), article.topicConfidence, article.score, article.scoreReasoning,
      article.fingerprint, article.dedupKey, article.collectedAt,
      article.metadata ? JSON.stringify(article.metadata) : null,
    );
  },

  insertBatch(articles: ScoredArticle[]): void {
    withTransaction(() => {
      for (const article of articles) {
        this.insert(article);
      }
    });
  },

  exists(dedupKey: string): boolean {
    const row = db.prepare("SELECT 1 FROM articles WHERE dedup_key = ?").get(dedupKey);
    return !!row;
  },

  existsFingerprint(fingerprint: string): boolean {
    const row = db.prepare("SELECT 1 FROM articles WHERE fingerprint = ?").get(fingerprint);
    return !!row;
  },

  getRecent(limit = 50, offset = 0, topics?: TopicCategory[]): ScoredArticle[] {
    let sql = "SELECT * FROM articles";
    const params: unknown[] = [];

    // Validate topics against the known set to prevent LIKE injection
    const VALID_TOPIC_SET = new Set<string>(["ai_ml", "finance", "crypto", "geopolitics", "tech_business", "science", "regulatory", "viral_social"]);
    const safeTopic = topics?.filter(t => VALID_TOPIC_SET.has(t));

    if (safeTopic && safeTopic.length > 0) {
      const conditions = safeTopic.map(() => "topics LIKE ?");
      sql += ` WHERE (${conditions.join(" OR ")})`;
      for (const t of safeTopic) params.push(`%"${t}"%`);
    }

    sql += " ORDER BY collected_at DESC LIMIT ? OFFSET ?";
    params.push(limit, offset);

    const rows = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
    return rows.map(rowToArticle);
  },

  getTrending(limit = 20): ScoredArticle[] {
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const rows = db.prepare(
      "SELECT * FROM articles WHERE collected_at > ? ORDER BY score DESC LIMIT ?"
    ).all(cutoff, limit) as Array<Record<string, unknown>>;
    return rows.map(rowToArticle);
  },

  getByScoreRange(minScore: number, maxScore: number, since: string): ScoredArticle[] {
    const rows = db.prepare(
      "SELECT * FROM articles WHERE score >= ? AND score <= ? AND collected_at > ? ORDER BY score DESC"
    ).all(minScore, maxScore, since) as Array<Record<string, unknown>>;
    return rows.map(rowToArticle);
  },

  getSince(since: string): ScoredArticle[] {
    const rows = db.prepare(
      "SELECT * FROM articles WHERE collected_at > ? ORDER BY score DESC"
    ).all(since) as Array<Record<string, unknown>>;
    return rows.map(rowToArticle);
  },

  count(): number {
    const row = db.prepare("SELECT COUNT(*) as cnt FROM articles").get() as { cnt: number };
    return row.cnt;
  },

  countSince(since: string): number {
    const row = db.prepare("SELECT COUNT(*) as cnt FROM articles WHERE collected_at > ?").get(since) as { cnt: number };
    return row.cnt;
  },
};

function rowToArticle(row: Record<string, unknown>): ScoredArticle {
  return {
    id: row.id as string,
    title: row.title as string,
    url: row.url as string,
    snippet: row.snippet as string,
    source: row.source as string,
    sourceAdapter: row.source_adapter as string,
    publishedAt: row.published_at as string | undefined,
    author: row.author as string | undefined,
    imageUrl: row.image_url as string | undefined,
    symbols: row.symbols ? JSON.parse(row.symbols as string) : undefined,
    topics: JSON.parse((row.topics as string) || "[]"),
    topicConfidence: row.topic_confidence as number,
    score: row.score as number,
    scoreReasoning: row.score_reasoning as string,
    fingerprint: row.fingerprint as string,
    dedupKey: row.dedup_key as string,
    collectedAt: row.collected_at as string,
    metadata: row.metadata ? JSON.parse(row.metadata as string) : undefined,
  };
}

// ═══ Digests Repository ═══

export const digestsRepo = {
  insert(digest: Digest): void {
    db.prepare(`
      INSERT INTO digests (id, type, content, article_count, top_topics, generated_at, period_start, period_end)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      digest.id, digest.type, digest.content, digest.articleCount,
      JSON.stringify(digest.topTopics), digest.generatedAt, digest.periodStart, digest.periodEnd,
    );
  },

  getRecent(type?: "daily" | "weekly" | "flash", limit = 20): Digest[] {
    let sql = "SELECT * FROM digests";
    const params: unknown[] = [];

    if (type) {
      sql += " WHERE type = ?";
      params.push(type);
    }

    sql += " ORDER BY generated_at DESC LIMIT ?";
    params.push(limit);

    const rows = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
    return rows.map(row => ({
      id: row.id as string,
      type: row.type as "daily" | "weekly" | "flash",
      content: row.content as string,
      articleCount: row.article_count as number,
      topTopics: JSON.parse((row.top_topics as string) || "[]"),
      generatedAt: row.generated_at as string,
      periodStart: row.period_start as string,
      periodEnd: row.period_end as string,
    }));
  },

  count(): number {
    const row = db.prepare("SELECT COUNT(*) as cnt FROM digests").get() as { cnt: number };
    return row.cnt;
  },
};

// ═══ Sources Repository ═══

export const sourcesRepo = {
  upsert(health: SourceHealth): void {
    db.prepare(`
      INSERT INTO sources (id, name, last_success, last_error, success_count, error_count, avg_latency_ms, enabled)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        last_success = excluded.last_success,
        last_error = excluded.last_error,
        success_count = excluded.success_count,
        error_count = excluded.error_count,
        avg_latency_ms = excluded.avg_latency_ms,
        enabled = excluded.enabled
    `).run(
      health.id, health.name, health.lastSuccess, health.lastError,
      health.successCount, health.errorCount, health.avgLatencyMs,
      health.enabled ? 1 : 0,
    );
  },

  getAll(): SourceHealth[] {
    const rows = db.prepare("SELECT * FROM sources").all() as Array<Record<string, unknown>>;
    return rows.map(row => ({
      id: row.id as string,
      name: row.name as string,
      lastSuccess: row.last_success as string | null,
      lastError: row.last_error as string | null,
      successCount: row.success_count as number,
      errorCount: row.error_count as number,
      avgLatencyMs: row.avg_latency_ms as number,
      enabled: !!(row.enabled as number),
    }));
  },
};

// ═══ Topics Repository ═══

export const topicsRepo = {
  upsert(topic: TopicConfig): void {
    db.prepare(`
      INSERT INTO topics (id, label, color, keywords, enabled)
      VALUES (?, ?, ?, ?, 1)
      ON CONFLICT(id) DO UPDATE SET
        label = excluded.label,
        color = excluded.color,
        keywords = excluded.keywords
    `).run(topic.id, topic.label, topic.color, JSON.stringify(topic.keywords));
  },

  getAll(): TopicConfig[] {
    const rows = db.prepare("SELECT * FROM topics WHERE enabled = 1").all() as Array<Record<string, unknown>>;
    return rows.map(row => ({
      id: row.id as TopicCategory,
      label: row.label as string,
      color: row.color as string,
      keywords: JSON.parse((row.keywords as string) || "[]"),
    }));
  },
};

// ═══ Collection Jobs Repository ═══

export const jobsRepo = {
  insert(job: CollectionJob): void {
    db.prepare(`
      INSERT INTO collection_jobs (id, started_at, completed_at, articles_collected, articles_deduplicated, articles_classified, articles_scored, llm_cost_usd, errors)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      job.id, job.startedAt, job.completedAt, job.articlesCollected,
      job.articlesDeduplicated, job.articlesClassified, job.articlesScored,
      job.llmCostUsd, JSON.stringify(job.errors),
    );
  },

  update(job: CollectionJob): void {
    db.prepare(`
      UPDATE collection_jobs SET
        completed_at = ?, articles_collected = ?, articles_deduplicated = ?,
        articles_classified = ?, articles_scored = ?, llm_cost_usd = ?, errors = ?
      WHERE id = ?
    `).run(
      job.completedAt, job.articlesCollected, job.articlesDeduplicated,
      job.articlesClassified, job.articlesScored, job.llmCostUsd,
      JSON.stringify(job.errors), job.id,
    );
  },

  getRecent(limit = 20): CollectionJob[] {
    const rows = db.prepare(
      "SELECT * FROM collection_jobs ORDER BY started_at DESC LIMIT ?"
    ).all(limit) as Array<Record<string, unknown>>;
    return rows.map(row => ({
      id: row.id as string,
      startedAt: row.started_at as string,
      completedAt: row.completed_at as string | null,
      articlesCollected: row.articles_collected as number,
      articlesDeduplicated: row.articles_deduplicated as number,
      articlesClassified: row.articles_classified as number,
      articlesScored: row.articles_scored as number,
      llmCostUsd: row.llm_cost_usd as number,
      errors: JSON.parse((row.errors as string) || "[]"),
    }));
  },
};

// ═══ LLM Costs Repository ═══

export const llmCostsRepo = {
  insert(providerId: string, modelId: string, inputTokens: number, outputTokens: number, costUsd: number, requestType: string): void {
    db.prepare(`
      INSERT INTO llm_costs (provider_id, model_id, input_tokens, output_tokens, cost_usd, request_type, timestamp)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(providerId, modelId, inputTokens, outputTokens, costUsd, requestType, new Date().toISOString());
  },

  getTotalCost(): number {
    const row = db.prepare("SELECT COALESCE(SUM(cost_usd), 0) as total FROM llm_costs").get() as { total: number };
    return row.total;
  },

  getCostSince(since: string): number {
    const row = db.prepare("SELECT COALESCE(SUM(cost_usd), 0) as total FROM llm_costs WHERE timestamp > ?").get(since) as { total: number };
    return row.total;
  },

  getByProvider(): Array<{ providerId: string; modelId: string; requests: number; totalCost: number }> {
    const rows = db.prepare(`
      SELECT provider_id, model_id, COUNT(*) as requests, SUM(cost_usd) as total_cost
      FROM llm_costs GROUP BY provider_id, model_id ORDER BY total_cost DESC
    `).all() as Array<Record<string, unknown>>;
    return rows.map(row => ({
      providerId: row.provider_id as string,
      modelId: row.model_id as string,
      requests: row.requests as number,
      totalCost: row.total_cost as number,
    }));
  },
};

// ═══ Seed default topics ═══

export function seedTopics(): void {
  const defaults: TopicConfig[] = [
    { id: "ai_ml", label: "AI / ML", color: "#c084fc", keywords: ["artificial intelligence", "machine learning", "deep learning", "LLM", "GPT", "Claude", "transformer", "neural network", "OpenAI", "Anthropic", "Google DeepMind", "AI safety", "AGI", "foundation model", "fine-tuning", "RLHF", "diffusion model", "computer vision", "NLP", "AI agent"] },
    { id: "finance", label: "Finance", color: "#00ff88", keywords: ["stock market", "earnings", "IPO", "SEC", "Federal Reserve", "interest rate", "GDP", "inflation", "bond", "hedge fund", "M&A", "acquisition", "revenue", "profit", "Wall Street", "S&P 500", "Nasdaq", "Dow Jones", "trading", "investment"] },
    { id: "crypto", label: "Crypto", color: "#ffd93d", keywords: ["Bitcoin", "Ethereum", "cryptocurrency", "blockchain", "DeFi", "NFT", "Web3", "mining", "staking", "altcoin", "Binance", "Coinbase", "crypto exchange", "token", "smart contract", "Layer 2", "Solana", "stablecoin", "CBDC", "halving"] },
    { id: "geopolitics", label: "Geopolitics", color: "#ff4757", keywords: ["sanctions", "trade war", "NATO", "UN", "tariff", "diplomacy", "conflict", "military", "nuclear", "election", "coup", "alliance", "sovereignty", "embargo", "territory", "summit", "treaty", "foreign policy", "intelligence", "espionage"] },
    { id: "tech_business", label: "Tech Business", color: "#00ccff", keywords: ["startup", "funding round", "Series A", "venture capital", "unicorn", "layoff", "hiring", "CEO", "merger", "partnership", "valuation", "revenue", "growth", "market share", "disruption", "pivot", "scale", "exit", "SPAC", "tech company"] },
    { id: "science", label: "Science", color: "#38bdf8", keywords: ["discovery", "research", "breakthrough", "NASA", "space", "quantum", "physics", "biology", "chemistry", "medicine", "vaccine", "clinical trial", "genome", "CRISPR", "fusion", "renewable", "asteroid", "exoplanet", "particle", "telescope"] },
    { id: "regulatory", label: "Regulatory", color: "#ff8c42", keywords: ["regulation", "compliance", "antitrust", "privacy", "GDPR", "FTC", "EU", "legislation", "bill", "executive order", "ban", "restriction", "license", "audit", "enforcement", "fine", "penalty", "court ruling", "Supreme Court", "Congress"] },
    { id: "viral_social", label: "Viral / Social", color: "#f472b6", keywords: ["viral", "trending", "meme", "controversy", "backlash", "boycott", "influencer", "social media", "TikTok", "YouTube", "Reddit", "Twitter", "X.com", "mass adoption", "movement", "protest", "petition", "cultural", "phenomenon", "outrage"] },
  ];

  for (const topic of defaults) {
    topicsRepo.upsert(topic);
  }
}
