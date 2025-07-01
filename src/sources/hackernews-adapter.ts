// sources/hackernews-adapter.ts — Hacker News via Algolia API (no auth required)

import type { SourceAdapter, HNSearchResponse } from "./types.js";
import type { RawArticle } from "../shared/types.js";

const HN_API = "https://hn.algolia.com/api/v1";

// Search for high-signal stories across AI/tech/finance
const HN_QUERIES = [
  "AI artificial intelligence",
  "LLM GPT Claude",
  "startup funding",
  "cryptocurrency blockchain",
  "Show HN",
];

export class HackerNewsAdapter implements SourceAdapter {
  id = "hackernews";
  name = "Hacker News";
  enabled = true;

  async collect(): Promise<RawArticle[]> {
    const articles: RawArticle[] = [];

    // Fetch front page stories
    try {
      const frontPage = await this.fetchFrontPage();
      articles.push(...frontPage);
    } catch (err) {
      console.warn(`[hackernews] Front page fetch failed:`, err instanceof Error ? err.message : String(err));
    }

    // Search queries in parallel
    const promises = HN_QUERIES.map(q => this.search(q));
    const results = await Promise.allSettled(promises);

    for (const result of results) {
      if (result.status === "fulfilled") {
        articles.push(...result.value);
      }
    }

    return articles;
  }

  private async fetchFrontPage(): Promise<RawArticle[]> {
    const res = await fetch(`${HN_API}/search?tags=front_page&hitsPerPage=30`, {
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return [];

    const data: HNSearchResponse = await res.json();
    return data.hits
      .filter(h => h.url)
      .map(h => ({
        title: h.title,
        url: h.url,
        snippet: h.story_text?.slice(0, 300) || `${h.points} points, ${h.num_comments} comments`,
        source: "Hacker News",
        sourceAdapter: this.id,
        publishedAt: h.created_at,
        author: h.author,
        metadata: { points: h.points, comments: h.num_comments },
      }));
  }

  private async search(query: string): Promise<RawArticle[]> {
    const params = new URLSearchParams({
      query,
      tags: "story",
      hitsPerPage: "15",
      numericFilters: `created_at_i>${Math.floor(Date.now() / 1000) - 86400}`,
    });

    const res = await fetch(`${HN_API}/search?${params}`, {
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return [];

    const data: HNSearchResponse = await res.json();
    return data.hits
      .filter(h => h.url)
      .map(h => ({
        title: h.title,
        url: h.url,
        snippet: h.story_text?.slice(0, 300) || `${h.points} points, ${h.num_comments} comments`,
        source: "Hacker News",
        sourceAdapter: this.id,
        publishedAt: h.created_at,
        author: h.author,
        metadata: { points: h.points, comments: h.num_comments },
      }));
  }
}
