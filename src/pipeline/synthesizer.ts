// pipeline/synthesizer.ts — Digest generation (daily/weekly/flash)

import type { ScoredArticle, Digest, TopicCategory } from "../shared/types.js";
import { llmRegistry } from "../llm/registry.js";
import { digestPrompt } from "../llm/prompts.js";
import { generateId } from "../shared/utils.js";
import { articlesRepo, digestsRepo } from "../db/repositories.js";
import { eventBus } from "../shared/events.js";
import { config } from "../config.js";

/**
 * Generate a digest from recent articles.
 */
export async function generateDigest(type: "daily" | "weekly" | "flash"): Promise<Digest | null> {
  const now = new Date();
  let periodStart: string;
  let articles: ScoredArticle[];

  switch (type) {
    case "daily": {
      periodStart = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
      articles = articlesRepo.getSince(periodStart);
      break;
    }
    case "weekly": {
      periodStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
      articles = articlesRepo.getSince(periodStart);
      break;
    }
    case "flash": {
      periodStart = new Date(now.getTime() - 4 * 60 * 60 * 1000).toISOString();
      articles = articlesRepo.getByScoreRange(config.flashScoreThreshold, 10, periodStart);
      break;
    }
  }

  if (articles.length === 0) {
    console.log(`[synthesizer] No articles for ${type} digest`);
    return null;
  }

  // Sort by score descending, take top articles for the prompt
  articles.sort((a, b) => b.score - a.score);
  const topArticles = articles.slice(0, type === "flash" ? 5 : 30);

  const periodEnd = now.toISOString();

  // Count top topics
  const topicCounts = new Map<TopicCategory, number>();
  for (const article of articles) {
    for (const topic of article.topics) {
      topicCounts.set(topic, (topicCounts.get(topic) || 0) + 1);
    }
  }
  const topTopics = Array.from(topicCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([topic]) => topic);

  let content: string;

  if (llmRegistry.hasProvider()) {
    try {
      const prompt = digestPrompt(type, topArticles.map(a => ({
        title: a.title, url: a.url, score: a.score, topics: a.topics, snippet: a.snippet,
      })), { start: periodStart, end: periodEnd });

      const response = await llmRegistry.chatCompletion(
        [
          { role: "system", content: "You are an elite intelligence analyst producing intelligence digests. Write in markdown." },
          { role: "user", content: prompt },
        ],
        0.4,
        4096,
        false,
        "digest",
      );

      content = response.content;
    } catch (err) {
      console.error(`[synthesizer] LLM failed, generating basic digest:`, err instanceof Error ? err.message : err);
      content = generateBasicDigest(type, topArticles, periodStart, periodEnd);
    }
  } else {
    content = generateBasicDigest(type, topArticles, periodStart, periodEnd);
  }

  const digest: Digest = {
    id: generateId(),
    type,
    content,
    articleCount: articles.length,
    topTopics,
    generatedAt: now.toISOString(),
    periodStart,
    periodEnd,
  };

  digestsRepo.insert(digest);
  eventBus.emit("digest:generated", digest);
  console.log(`[synthesizer] ${type} digest generated: ${articles.length} articles, ${topTopics.join(", ")}`);

  return digest;
}

/**
 * Basic non-LLM digest — simple listing grouped by topic
 */
function generateBasicDigest(
  type: string,
  articles: ScoredArticle[],
  periodStart: string,
  periodEnd: string,
): string {
  const lines: string[] = [
    `# Intel Hub ${type.charAt(0).toUpperCase() + type.slice(1)} Digest`,
    `**Period:** ${new Date(periodStart).toLocaleDateString()} — ${new Date(periodEnd).toLocaleDateString()}`,
    `**Articles:** ${articles.length}`,
    "",
  ];

  // Group by topic
  const byTopic = new Map<string, ScoredArticle[]>();
  for (const article of articles) {
    const topic = article.topics[0] || "other";
    if (!byTopic.has(topic)) byTopic.set(topic, []);
    byTopic.get(topic)!.push(article);
  }

  for (const [topic, topicArticles] of byTopic) {
    lines.push(`## ${topic.replace("_", " ").toUpperCase()}`);
    for (const a of topicArticles.slice(0, 10)) {
      lines.push(`- **[${a.score}/10]** [${a.title}](${a.url})`);
      if (a.scoreReasoning) lines.push(`  _${a.scoreReasoning}_`);
    }
    lines.push("");
  }

  return lines.join("\n");
}
