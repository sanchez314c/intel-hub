// sources/newsapi-adapter.ts — NewsAPI.org adapter

import type { SourceAdapter, NewsAPIResponse } from "./types.js";
import type { RawArticle } from "../shared/types.js";
import { config } from "../config.js";
import { Throttle } from "../shared/utils.js";

const throttle = new Throttle(2, 500);
const NEWSAPI_URL = "https://newsapi.org/v2";

const QUERIES = [
  "artificial intelligence OR machine learning",
  "cryptocurrency OR blockchain",
  "technology business startup",
  "geopolitics trade sanctions",
];

export class NewsAPIAdapter implements SourceAdapter {
  id = "newsapi";
  name = "NewsAPI";
  enabled = !!config.newsApiKey;

  async collect(): Promise<RawArticle[]> {
    if (!this.enabled) return [];

    const articles: RawArticle[] = [];

    // Top headlines
    try {
      const headlines = await this.fetchHeadlines();
      articles.push(...headlines);
    } catch (err) {
      console.warn(`[newsapi] Headlines fetch failed:`, err instanceof Error ? err.message : String(err));
    }

    // Query-based search
    const promises = QUERIES.map(q => this.search(q));
    const results = await Promise.allSettled(promises);

    for (const result of results) {
      if (result.status === "fulfilled") {
        articles.push(...result.value);
      }
    }

    return articles;
  }

  private async fetchHeadlines(): Promise<RawArticle[]> {
    await throttle.acquire();
    try {
      const params = new URLSearchParams({
        category: "technology",
        language: "en",
        pageSize: "20",
      });

      const res = await fetch(`${NEWSAPI_URL}/top-headlines?${params}`, {
        headers: { "X-Api-Key": config.newsApiKey },
        signal: AbortSignal.timeout(10000),
      });

      if (!res.ok) return [];

      const data: NewsAPIResponse = await res.json();
      return this.mapArticles(data);
    } catch {
      return [];
    } finally {
      throttle.release();
    }
  }

  private async search(query: string): Promise<RawArticle[]> {
    await throttle.acquire();
    try {
      const from = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split("T")[0];
      const params = new URLSearchParams({
        q: query,
        language: "en",
        sortBy: "publishedAt",
        pageSize: "15",
        from,
      });

      const res = await fetch(`${NEWSAPI_URL}/everything?${params}`, {
        headers: { "X-Api-Key": config.newsApiKey },
        signal: AbortSignal.timeout(10000),
      });

      if (!res.ok) return [];

      const data: NewsAPIResponse = await res.json();
      return this.mapArticles(data);
    } catch {
      return [];
    } finally {
      throttle.release();
    }
  }

  private mapArticles(data: NewsAPIResponse): RawArticle[] {
    if (data.status !== "ok" || !data.articles?.length) return [];

    return data.articles
      .filter(a => a.title && a.url && !a.title.includes("[Removed]"))
      .map(a => ({
        title: a.title,
        url: a.url,
        snippet: (a.description || "").slice(0, 500),
        source: a.source?.name || "NewsAPI",
        sourceAdapter: this.id,
        publishedAt: a.publishedAt || undefined,
        author: a.author || undefined,
        imageUrl: a.urlToImage || undefined,
      }));
  }
}
