// sources/twitter-adapter.ts — X/Twitter via SearXNG site:x.com (no auth required)

import type { SourceAdapter, SearXNGResponse } from "./types.js";
import type { RawArticle } from "../shared/types.js";
import { config } from "../config.js";
import { Throttle } from "../shared/utils.js";

const throttle = new Throttle(4, 300);

// High-signal Twitter search queries
const TWITTER_QUERIES = [
  "site:x.com AI news breaking",
  "site:x.com OpenAI Anthropic announcement",
  "site:x.com tech layoffs hiring",
  "site:x.com crypto Bitcoin breaking",
  "site:x.com viral tech trending",
  "site:x.com geopolitics sanctions trade",
];

export class TwitterAdapter implements SourceAdapter {
  id = "twitter";
  name = "X / Twitter";
  enabled = true;

  async collect(): Promise<RawArticle[]> {
    const articles: RawArticle[] = [];

    const promises = TWITTER_QUERIES.map(q => this.search(q));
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

      return data.results
        .filter(r => r.url.includes("x.com") || r.url.includes("twitter.com"))
        .slice(0, 8)
        .map(r => ({
          title: r.title || "Untitled",
          url: r.url,
          snippet: (r.content || "").slice(0, 400),
          source: "X.com",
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
