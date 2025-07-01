// llm/prompts.ts — All LLM prompt templates for classification, scoring, and digest generation

import type { TopicCategory } from "../shared/types.js";

const TOPIC_LIST = `
- ai_ml: AI, machine learning, deep learning, LLMs, foundation models, AI safety, AGI
- finance: Stock market, earnings, IPOs, M&A, Federal Reserve, bonds, investment
- crypto: Bitcoin, Ethereum, blockchain, DeFi, NFTs, crypto exchanges, stablecoins
- geopolitics: Sanctions, trade wars, conflicts, elections, diplomacy, military
- tech_business: Startups, funding rounds, layoffs, partnerships, valuations, big tech
- science: Scientific discoveries, space, quantum, medicine, climate, energy
- regulatory: Regulations, antitrust, privacy laws, government enforcement, court rulings
- viral_social: Viral content, trending topics, social media events, controversies
`;

/**
 * Classification prompt — batched, assigns topics to multiple articles at once.
 * Expected output: JSON array of { index, topics, confidence }
 */
export function classifyPrompt(articles: Array<{ index: number; title: string; snippet: string }>): string {
  const articleList = articles.map(a =>
    `[${a.index}] "${a.title}" — ${a.snippet.slice(0, 200)}`
  ).join("\n");

  return `You are a news classification engine. Classify each article into one or more topic categories.

CATEGORIES:
${TOPIC_LIST}

ARTICLES:
${articleList}

For each article, assign 1-3 most relevant categories and a confidence score (0-1).

Respond with ONLY a JSON array:
[
  { "index": 0, "topics": ["ai_ml", "tech_business"], "confidence": 0.9 },
  ...
]`;
}

/**
 * Scoring prompt — batched, scores articles for significance/impact.
 * Expected output: JSON array of { index, score, reasoning }
 */
export function scorePrompt(articles: Array<{ index: number; title: string; snippet: string; topics: TopicCategory[] }>): string {
  const articleList = articles.map(a =>
    `[${a.index}] [${a.topics.join(",")}] "${a.title}" — ${a.snippet.slice(0, 200)}`
  ).join("\n");

  return `You are an intelligence analyst scoring news articles on a 1-10 scale for significance and impact.

SCORING CRITERIA:
- 9-10: Breaking/world-changing (major acquisitions >$1B, wars, paradigm shifts, critical AI safety events)
- 7-8: Highly significant (major funding >$100M, key personnel changes, regulatory shifts, scientific breakthroughs)
- 5-6: Notable (interesting developments, moderate funding rounds, product launches, policy updates)
- 3-4: Routine news (minor updates, opinion pieces, incremental progress)
- 1-2: Low signal (promotional content, recycled news, clickbait)

ARTICLES:
${articleList}

Score each article with a brief reasoning (10-20 words).

Respond with ONLY a JSON array:
[
  { "index": 0, "score": 7, "reasoning": "Major AI lab acquisition signals industry consolidation" },
  ...
]`;
}

/**
 * Digest generation prompt — produces a markdown intelligence brief.
 */
export function digestPrompt(
  type: "daily" | "weekly" | "flash",
  articles: Array<{ title: string; url: string; score: number; topics: TopicCategory[]; snippet: string }>,
  period: { start: string; end: string },
): string {
  const articleList = articles.map((a, i) =>
    `${i + 1}. [Score ${a.score}] [${a.topics.join(",")}] "${a.title}"\n   ${a.snippet.slice(0, 150)}\n   ${a.url}`
  ).join("\n\n");

  const typeInstructions: Record<string, string> = {
    daily: "Write a concise daily intelligence digest. Organize by topic category. Highlight the top 3-5 most significant stories. Include brief analysis of trends.",
    weekly: "Write a comprehensive weekly intelligence summary. Include trend analysis, notable patterns across the week, and forward-looking implications. Group by theme rather than chronology.",
    flash: "Write an urgent flash alert for this high-priority story. Be concise but include all critical details. Explain why this matters and potential implications.",
  };

  return `You are an elite intelligence analyst producing a ${type} digest.

PERIOD: ${period.start} to ${period.end}
ARTICLES (${articles.length} total, sorted by score):

${articleList}

INSTRUCTIONS:
${typeInstructions[type]}

Output format: Markdown with headers, bullet points, and bold for emphasis.
Include source links where relevant.
End with a "Key Takeaways" section with 3-5 bullet points.`;
}
