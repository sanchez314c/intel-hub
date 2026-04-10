// engine.ts — Main engine orchestrator

import { Scheduler } from "./scheduler/scheduler.js";
import { seedTopics, articlesRepo, digestsRepo, jobsRepo, llmCostsRepo } from "./db/repositories.js";
import { sourceRegistry } from "./sources/registry.js";
import { eventBus } from "./shared/events.js";
import type { EngineState, PipelineStats, TopicCategory } from "./shared/types.js";

export class Engine {
  private scheduler: Scheduler;
  private running = false;

  constructor() {
    this.scheduler = new Scheduler();
  }

  start(): void {
    if (this.running) return;

    console.log("[engine] Initializing Intel Hub...");

    // Seed default topic categories
    seedTopics();

    // Log source availability
    const sources = sourceRegistry.getAll();
    const enabled = sources.filter(s => s.enabled);
    console.log(`[engine] Sources: ${enabled.length}/${sources.length} enabled`);
    for (const s of sources) {
      console.log(`  ${s.enabled ? "+" : "-"} ${s.name} (${s.id})`);
    }

    // Start the scheduler
    this.scheduler.start();
    this.running = true;

    eventBus.emit("engine:started");
    console.log("[engine] Intel Hub running");
  }

  stop(): void {
    if (!this.running) return;
    this.scheduler.stop();
    this.running = false;
    eventBus.emit("engine:stopped");
    console.log("[engine] Intel Hub stopped");
  }

  getState(): EngineState {
    const schedulerState = this.scheduler.getState();
    const now24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    return {
      running: this.running,
      sweepInProgress: schedulerState.running,
      lastSweepAt: schedulerState.lastSweepAt,
      nextSweepAt: schedulerState.nextSweepAt,
      totalArticles: articlesRepo.count(),
      totalDigests: digestsRepo.count(),
      stats: this.getStats(now24h),
    };
  }

  private getStats(since24h: string): PipelineStats {
    const articles24h = articlesRepo.countSince(since24h);
    const totalArticles = articlesRepo.count();
    const recentArticles = articlesRepo.getRecent(200);

    // Count topics
    const topicCounts = new Map<TopicCategory, number>();
    for (const article of recentArticles) {
      for (const topic of article.topics) {
        topicCounts.set(topic, (topicCounts.get(topic) || 0) + 1);
      }
    }

    const topTopics = Array.from(topicCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([topic, count]) => ({ topic, count }));

    // dedupRatio: fraction of recent articles that survived dedup vs total raw collected.
    // We approximate using the ratio of scored articles to all collected (stored in jobs).
    // As a simple proxy: articles stored vs articles that would exist without dedup (use jobs data if available).
    // For now track it directly from recent jobs. Fallback: 0 when insufficient data.
    const recentJobs = jobsRepo.getRecent(10);
    let dedupRatio = 0;
    if (recentJobs.length > 0) {
      const totalCollected = recentJobs.reduce((s, j) => s + j.articlesCollected, 0);
      const totalDeduped = recentJobs.reduce((s, j) => s + j.articlesDeduplicated, 0);
      dedupRatio = totalCollected > 0 ? totalDeduped / totalCollected : 0;
    }

    return {
      totalArticles24h: articles24h,
      dedupRatio,
      llmCost24h: llmCostsRepo.getCostSince(since24h),
      topTopics,
      sourceHealth: sourceRegistry.getHealth(),
      lastSweepAt: this.scheduler.getState().lastSweepAt,
    };
  }
}
