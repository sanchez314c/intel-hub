// pipeline/types.ts — Pipeline stage types

import type { RawArticle, ClassifiedArticle, ScoredArticle, TopicCategory } from "../shared/types.js";

export interface DedupResult {
  unique: RawArticle[];
  duplicateCount: number;
}

export interface ClassifyResult {
  classified: ClassifiedArticle[];
  llmCostUsd: number;
}

export interface ScoreResult {
  scored: ScoredArticle[];
  llmCostUsd: number;
}

export interface ClassifyItem {
  index: number;
  topics: TopicCategory[];
  confidence: number;
}

export interface ScoreItem {
  index: number;
  score: number;
  reasoning: string;
}
