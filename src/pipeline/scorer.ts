// pipeline/scorer.ts — Article significance scoring via batched LLM call

import type { ClassifiedArticle, ScoredArticle } from "../shared/types.js";
import type { ScoreResult, ScoreItem } from "./types.js";
import { llmRegistry } from "../llm/registry.js";
import { scorePrompt } from "../llm/prompts.js";
import { parseJsonSafe, generateId, normalizeUrl, simHash } from "../shared/utils.js";
import { config } from "../config.js";

/**
 * Score classified articles for significance (1-10) via batched LLM calls.
 * Falls back to heuristic scoring if no LLM available.
 */
export async function score(articles: ClassifiedArticle[]): Promise<ScoreResult> {
  if (articles.length === 0) return { scored: [], llmCostUsd: 0 };

  // If no LLM available, use heuristic scoring
  if (!llmRegistry.hasProvider()) {
    return { scored: articles.map(a => heuristicScore(a)), llmCostUsd: 0 };
  }

  const batchSize = config.classifyBatchSize;
  const scored: ScoredArticle[] = [];
  let totalCost = 0;

  for (let i = 0; i < articles.length; i += batchSize) {
    const batch = articles.slice(i, i + batchSize);
    const indexed = batch.map((a, idx) => ({
      index: idx,
      title: a.title,
      snippet: a.snippet,
      topics: a.topics,
    }));

    try {
      const prompt = scorePrompt(indexed);
      const response = await llmRegistry.chatCompletion(
        [
          { role: "system", content: "You are an intelligence analyst. Score news articles 1-10. Respond only with valid JSON arrays." },
          { role: "user", content: prompt },
        ],
        0.1,
        2048,
        true,
      );

      // Actual cost tracking is handled by costTracker in llmRegistry.callProvider
      if (response.usage) {
        totalCost += response.usage.totalTokens * 0.000001; // rough per-job estimate; accurate cost in llm_costs table
      }

      const results = parseJsonSafe<ScoreItem[]>(response.content);

      if (results && Array.isArray(results)) {
        for (const result of results) {
          const article = batch[result.index];
          if (!article) continue;

          scored.push(toScoredArticle(article, result.score, result.reasoning || ""));
        }

        // Fill in any missing
        for (let j = 0; j < batch.length; j++) {
          const alreadyScored = results.some(r => r.index === j);
          if (!alreadyScored) {
            scored.push(heuristicScore(batch[j]));
          }
        }
      } else {
        scored.push(...batch.map(a => heuristicScore(a)));
      }
    } catch (err) {
      console.error(`[scorer] LLM error, falling back to heuristics:`, err instanceof Error ? err.message : err);
      scored.push(...batch.map(a => heuristicScore(a)));
    }
  }

  console.log(`[scorer] ${scored.length} articles scored`);
  return { scored, llmCostUsd: totalCost };
}

function toScoredArticle(article: ClassifiedArticle, scoreVal: number, reasoning: string): ScoredArticle {
  const extended = article as ClassifiedArticle & { _fingerprint?: string; _dedupKey?: string };
  return {
    ...article,
    id: generateId(),
    score: Math.max(1, Math.min(10, Math.round(scoreVal))),
    scoreReasoning: reasoning,
    fingerprint: extended._fingerprint || simHash(`${article.title} ${article.snippet}`),
    dedupKey: extended._dedupKey || normalizeUrl(article.url),
    collectedAt: new Date().toISOString(),
  };
}

/**
 * Fallback heuristic scoring based on source + engagement signals
 */
function heuristicScore(article: ClassifiedArticle): ScoredArticle {
  let score = 5; // Default mid-range

  // Source credibility boost
  const source = (article.source || "").toLowerCase();
  if (["reuters", "bloomberg", "wsj", "nyt"].some(s => source.includes(s))) score += 1;
  if (source.includes("techcrunch") || source.includes("verge")) score += 0.5;

  // Engagement signals (from metadata)
  const meta = article.metadata as Record<string, number> | undefined;
  if (meta?.points && meta.points > 200) score += 1;
  if (meta?.comments && meta.comments > 100) score += 0.5;
  if (meta?.score && meta.score > 500) score += 1;

  // Topic boost (breaking news categories)
  if (article.topics.includes("ai_ml")) score += 0.5;
  if (article.topics.includes("geopolitics")) score += 0.5;

  // Title signal words
  const title = article.title.toLowerCase();
  if (["breaking", "exclusive", "urgent"].some(w => title.includes(w))) score += 1;
  if (["billion", "trillion"].some(w => title.includes(w))) score += 0.5;

  return toScoredArticle(article, Math.min(10, Math.round(score)), "Heuristic scoring");
}
