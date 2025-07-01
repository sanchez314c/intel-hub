// sources/searxng-adapter.ts — SearXNG web search adapter (workhorse, unlimited)

import type { SourceAdapter, SearXNGResponse } from "./types.js";
import type { RawArticle } from "../shared/types.js";
import { config } from "../config.js";
import { Throttle } from "../shared/utils.js";

const throttle = new Throttle(6, 200);

// Topic-based search queries for broad intelligence gathering
const SEARCH_QUERIES = [
  "AI artificial intelligence latest news today",
  "OpenAI Anthropic Google DeepMind news",
  "tech startup funding acquisition 2026",
  "cryptocurrency Bitcoin Ethereum market news",
  "geopolitics sanctions trade war news",
  "tech regulation antitrust privacy legislation",
  "science breakthrough discovery 2026",
  "viral trending technology social media",
  "stock market earnings Wall Street today",
  "AI safety alignment AGI risk",
];

export class SearXNGAdapter implements SourceAdapter {
  id = "searxng";
  name = "SearXNG Web Search";
  enabled = true;

  async collect(): Promise<RawArticle[]> {
    const articles: RawArticle[] = [];

    const promises = SEARCH_QUERIES.map(query => this.search(query));
    const results = await Promise.allSettled(promises);

    for (const result of results) {
      if (result.status === "fulfilled") {
        articles.push(...result.value);
      }
    }

    return articles;
  }

  private async search(query: string): Promise<RawArticle[]> {
    await throttle.acquire();
    try {
      const params = new URLSearchParams({
        q: query,
        format: "json",
        language: "en",
        time_range: "day",
      });

      const res = await fetch(`${config.searxngUrl}/search?${params}`, {
        signal: AbortSignal.timeout(15000),
      });

      if (!res.ok) return [];

      const data: SearXNGResponse = await res.json();
      if (!data.results?.length) return [];

      return data.results.slice(0, 10).map(r => ({
        title: r.title || "Untitled",
        url: r.url,
        snippet: (r.content || "").slice(0, 500),
        source: r.engine || "web",
        sourceAdapter: this.id,
        publishedAt: r.publishedDate || undefined,
      }));
    } catch {
      return [];
    } finally {
      throttle.release();
    }
  }
}
