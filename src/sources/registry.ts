// sources/registry.ts — Source adapter registry

import type { SourceAdapter } from "./types.js";
import type { RawArticle, SourceHealth } from "../shared/types.js";
import { SearXNGAdapter } from "./searxng-adapter.js";
import { HackerNewsAdapter } from "./hackernews-adapter.js";
import { RedditAdapter } from "./reddit-adapter.js";
import { TwitterAdapter } from "./twitter-adapter.js";
import { RSSAdapter } from "./rss-adapter.js";
import { AlpacaAdapter } from "./alpaca-adapter.js";
import { NewsAPIAdapter } from "./newsapi-adapter.js";
import { sourcesRepo } from "../db/repositories.js";
import { eventBus } from "../shared/events.js";

class SourceRegistry {
  private adapters: Map<string, SourceAdapter> = new Map();
  private healthMap: Map<string, SourceHealth> = new Map();

  constructor() {
    this.register(new SearXNGAdapter());
    this.register(new HackerNewsAdapter());
    this.register(new RedditAdapter());
    this.register(new TwitterAdapter());
    this.register(new RSSAdapter());
    this.register(new AlpacaAdapter());
    this.register(new NewsAPIAdapter());
  }

  private register(adapter: SourceAdapter): void {
    this.adapters.set(adapter.id, adapter);

    const health: SourceHealth = {
      id: adapter.id,
      name: adapter.name,
      lastSuccess: null,
      lastError: null,
      successCount: 0,
      errorCount: 0,
      avgLatencyMs: 0,
      enabled: adapter.enabled,
    };
    this.healthMap.set(adapter.id, health);
  }

  getEnabled(): SourceAdapter[] {
    return Array.from(this.adapters.values()).filter(a => a.enabled);
  }

  getAll(): SourceAdapter[] {
    return Array.from(this.adapters.values());
  }

  getHealth(): SourceHealth[] {
    return Array.from(this.healthMap.values());
  }

  /**
   * Collect from all enabled sources in parallel.
   * Returns aggregated raw articles with health tracking.
   */
  async collectAll(): Promise<RawArticle[]> {
    const enabled = this.getEnabled();
    console.log(`[sources] Collecting from ${enabled.length} sources: ${enabled.map(a => a.id).join(", ")}`);

    const results = await Promise.allSettled(
      enabled.map(adapter => this.collectWithHealth(adapter))
    );

    const articles: RawArticle[] = [];
    for (const result of results) {
      if (result.status === "fulfilled") {
        articles.push(...result.value);
      }
    }

    // Persist health to DB
    for (const health of this.healthMap.values()) {
      sourcesRepo.upsert(health);
    }

    console.log(`[sources] Total raw articles collected: ${articles.length}`);
    return articles;
  }

  private async collectWithHealth(adapter: SourceAdapter): Promise<RawArticle[]> {
    const health = this.healthMap.get(adapter.id)!;
    const start = Date.now();

    try {
      const articles = await adapter.collect();
      const latency = Date.now() - start;

      health.successCount++;
      health.lastSuccess = new Date().toISOString();
      health.avgLatencyMs = health.avgLatencyMs === 0
        ? latency
        : health.avgLatencyMs * 0.8 + latency * 0.2; // EMA

      console.log(`[sources] ${adapter.id}: ${articles.length} articles (${latency}ms)`);
      eventBus.emit("source:health", { ...health });
      return articles;
    } catch (err) {
      const latency = Date.now() - start;

      health.errorCount++;
      health.lastError = err instanceof Error ? err.message : String(err);
      health.avgLatencyMs = health.avgLatencyMs === 0
        ? latency
        : health.avgLatencyMs * 0.8 + latency * 0.2;

      console.error(`[sources] ${adapter.id} FAILED (${latency}ms):`, health.lastError);
      eventBus.emit("source:health", { ...health });
      return [];
    }
  }
}

export const sourceRegistry = new SourceRegistry();
