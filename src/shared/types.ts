// shared/types.ts — Core type definitions for Intel Hub

export type TopicCategory =
  | "ai_ml"
  | "finance"
  | "crypto"
  | "geopolitics"
  | "tech_business"
  | "science"
  | "regulatory"
  | "viral_social";

export interface TopicConfig {
  id: TopicCategory;
  label: string;
  color: string;
  keywords: string[];
}

export interface RawArticle {
  title: string;
  url: string;
  snippet: string;
  source: string;
  sourceAdapter: string;
  publishedAt?: string;
  author?: string;
  imageUrl?: string;
  symbols?: string[];
  metadata?: Record<string, unknown>;
}

export interface ClassifiedArticle extends RawArticle {
  topics: TopicCategory[];
  topicConfidence: number;
}

export interface ScoredArticle extends ClassifiedArticle {
  id: string;
  score: number;
  scoreReasoning: string;
  fingerprint: string;
  collectedAt: string;
  dedupKey: string;
}

export interface Digest {
  id: string;
  type: "daily" | "weekly" | "flash";
  content: string;
  articleCount: number;
  topTopics: TopicCategory[];
  generatedAt: string;
  periodStart: string;
  periodEnd: string;
}

export interface SourceHealth {
  id: string;
  name: string;
  lastSuccess: string | null;
  lastError: string | null;
  successCount: number;
  errorCount: number;
  avgLatencyMs: number;
  enabled: boolean;
}

export interface CollectionJob {
  id: string;
  startedAt: string;
  completedAt: string | null;
  articlesCollected: number;
  articlesDeduplicated: number;
  articlesClassified: number;
  articlesScored: number;
  llmCostUsd: number;
  errors: string[];
}

export interface PipelineStats {
  totalArticles24h: number;
  dedupRatio: number;
  llmCost24h: number;
  topTopics: Array<{ topic: TopicCategory; count: number }>;
  sourceHealth: SourceHealth[];
  lastSweepAt: string | null;
}

export interface EngineState {
  running: boolean;
  sweepInProgress: boolean;
  lastSweepAt: string | null;
  nextSweepAt: string | null;
  totalArticles: number;
  totalDigests: number;
  stats: PipelineStats;
}
