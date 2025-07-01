// pipeline/classifier.ts — Topic classification via batched LLM call

import type { RawArticle, ClassifiedArticle, TopicCategory } from "../shared/types.js";
import type { ClassifyResult, ClassifyItem } from "./types.js";
import { llmRegistry } from "../llm/registry.js";
import { classifyPrompt } from "../llm/prompts.js";
import { parseJsonSafe } from "../shared/utils.js";
import { config } from "../config.js";

const VALID_TOPICS = new Set<TopicCategory>([
  "ai_ml", "finance", "crypto", "geopolitics",
  "tech_business", "science", "regulatory", "viral_social",
]);

/**
 * Classify articles into topic categories using batched LLM calls.
 * Falls back to keyword-based classification if no LLM available.
 */
export async function classify(articles: RawArticle[]): Promise<ClassifyResult> {
  if (articles.length === 0) return { classified: [], llmCostUsd: 0 };

  // If no LLM available, fall back to keyword matching
  if (!llmRegistry.hasProvider()) {
    return { classified: articles.map(a => keywordClassify(a)), llmCostUsd: 0 };
  }

  const batchSize = config.classifyBatchSize;
  const classified: ClassifiedArticle[] = [];
  let totalCost = 0;

  for (let i = 0; i < articles.length; i += batchSize) {
    const batch = articles.slice(i, i + batchSize);
    const indexed = batch.map((a, idx) => ({
      index: idx,
      title: a.title,
      snippet: a.snippet,
    }));

    try {
      const prompt = classifyPrompt(indexed);
      const response = await llmRegistry.chatCompletion(
        [
          { role: "system", content: "You are a news classification engine. Respond only with valid JSON arrays." },
          { role: "user", content: prompt },
        ],
        0.2,
        2048,
        true,
      );

      // Actual cost tracking is handled by costTracker in llmRegistry.callProvider
      // We track tokens here for the job-level summary only
      if (response.usage) {
        totalCost += response.usage.totalTokens * 0.000001; // rough per-job estimate; accurate cost in llm_costs table
      }

      const results = parseJsonSafe<ClassifyItem[]>(response.content);

      if (results && Array.isArray(results)) {
        for (const result of results) {
          const article = batch[result.index];
          if (!article) continue;

          const validTopics = (result.topics || []).filter(t => VALID_TOPICS.has(t as TopicCategory)) as TopicCategory[];

          classified.push({
            ...article,
            topics: validTopics.length > 0 ? validTopics : keywordClassify(article).topics,
            topicConfidence: result.confidence || 0.5,
          });
        }

        // Fill in any missing articles (LLM didn't return them)
        for (let j = 0; j < batch.length; j++) {
          const alreadyClassified = results.some(r => r.index === j);
          if (!alreadyClassified) {
            classified.push(keywordClassify(batch[j]));
          }
        }
      } else {
        // LLM returned garbage — fall back to keywords for this batch
        classified.push(...batch.map(a => keywordClassify(a)));
      }
    } catch (err) {
      console.error(`[classify] LLM error, falling back to keywords:`, err instanceof Error ? err.message : err);
      classified.push(...batch.map(a => keywordClassify(a)));
    }
  }

  console.log(`[classify] ${classified.length} articles classified`);
  return { classified, llmCostUsd: totalCost };
}

/**
 * Fallback keyword-based classification
 */
function keywordClassify(article: RawArticle): ClassifiedArticle {
  const text = `${article.title} ${article.snippet}`.toLowerCase();
  const topics: TopicCategory[] = [];

  const keywordMap: Record<TopicCategory, string[]> = {
    ai_ml: ["ai", "artificial intelligence", "machine learning", "llm", "gpt", "claude", "openai", "anthropic", "deepmind", "neural", "transformer", "deep learning"],
    finance: ["stock", "earnings", "ipo", "federal reserve", "interest rate", "wall street", "s&p", "nasdaq", "dow", "investment", "hedge fund", "merger", "acquisition"],
    crypto: ["bitcoin", "ethereum", "crypto", "blockchain", "defi", "nft", "web3", "binance", "coinbase", "token", "mining", "staking"],
    geopolitics: ["sanctions", "trade war", "nato", "military", "nuclear", "election", "diplomacy", "conflict", "embargo", "summit"],
    tech_business: ["startup", "funding", "series a", "venture capital", "layoff", "ceo", "partnership", "valuation", "unicorn", "acquisition"],
    science: ["discovery", "nasa", "space", "quantum", "crispr", "vaccine", "genome", "telescope", "fusion", "research breakthrough"],
    regulatory: ["regulation", "antitrust", "gdpr", "ftc", "legislation", "ban", "enforcement", "fine", "court ruling", "compliance"],
    viral_social: ["viral", "trending", "meme", "controversy", "backlash", "boycott", "tiktok", "reddit", "influencer"],
  };

  for (const [topic, keywords] of Object.entries(keywordMap)) {
    if (keywords.some(kw => text.includes(kw))) {
      topics.push(topic as TopicCategory);
    }
  }

  // Default: tech_business if nothing matches
  if (topics.length === 0) topics.push("tech_business");

  return { ...article, topics, topicConfidence: 0.4 };
}
