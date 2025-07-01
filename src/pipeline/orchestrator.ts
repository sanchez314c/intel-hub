// pipeline/orchestrator.ts — Orchestrates the 5-stage collection pipeline

import type { ScoredArticle, CollectionJob } from "../shared/types.js";
import { sourceRegistry } from "../sources/registry.js";
import { dedup } from "./dedup.js";
import { classify } from "./classifier.js";
import { score } from "./scorer.js";
import { generateDigest } from "./synthesizer.js";
import { generateId } from "../shared/utils.js";
import { articlesRepo, jobsRepo } from "../db/repositories.js";
import { eventBus } from "../shared/events.js";
import { config } from "../config.js";

let sweepInProgress = false;

export function isSweeping(): boolean {
  return sweepInProgress;
}

/**
 * Execute a full collection pipeline sweep:
 * COLLECT → DEDUP → CLASSIFY → SCORE → STORE + BROADCAST
 */
export async function runSweep(): Promise<CollectionJob> {
  if (sweepInProgress) {
    throw new Error("Sweep already in progress");
  }

  sweepInProgress = true;
  const job: CollectionJob = {
    id: generateId(),
    startedAt: new Date().toISOString(),
    completedAt: null,
    articlesCollected: 0,
    articlesDeduplicated: 0,
    articlesClassified: 0,
    articlesScored: 0,
    llmCostUsd: 0,
    errors: [],
  };

  jobsRepo.insert(job);
  eventBus.emit("sweep:started", { jobId: job.id });
  console.log(`\n[sweep] ═══ Starting collection sweep ${job.id} ═══`);

  try {
    // Stage 1: COLLECT from all sources in parallel
    eventBus.emit("sweep:progress", { jobId: job.id, phase: "collect", count: 0 });
    const rawArticles = await sourceRegistry.collectAll();
    job.articlesCollected = rawArticles.length;
    console.log(`[sweep] Stage 1 COLLECT: ${rawArticles.length} raw articles`);

    if (rawArticles.length === 0) {
      job.completedAt = new Date().toISOString();
      jobsRepo.update(job);
      eventBus.emit("sweep:completed", job);
      sweepInProgress = false;
      return job;
    }

    // Cap articles per sweep
    const capped = rawArticles.slice(0, config.maxArticlesPerSweep);

    // Stage 2: DEDUP (local SimHash + URL)
    eventBus.emit("sweep:progress", { jobId: job.id, phase: "dedup", count: capped.length });
    const { unique, duplicateCount } = dedup(capped);
    job.articlesDeduplicated = duplicateCount;
    console.log(`[sweep] Stage 2 DEDUP: ${unique.length} unique (${duplicateCount} dupes removed)`);

    if (unique.length === 0) {
      job.completedAt = new Date().toISOString();
      jobsRepo.update(job);
      eventBus.emit("sweep:completed", job);
      sweepInProgress = false;
      return job;
    }

    // Stage 3: CLASSIFY (1 batched LLM call)
    eventBus.emit("sweep:progress", { jobId: job.id, phase: "classify", count: unique.length });
    const { classified, llmCostUsd: classifyCost } = await classify(unique);
    job.articlesClassified = classified.length;
    job.llmCostUsd += classifyCost;
    console.log(`[sweep] Stage 3 CLASSIFY: ${classified.length} articles classified`);

    // Stage 4: SCORE (1 batched LLM call)
    eventBus.emit("sweep:progress", { jobId: job.id, phase: "score", count: classified.length });
    const { scored, llmCostUsd: scoreCost } = await score(classified);
    job.articlesScored = scored.length;
    job.llmCostUsd += scoreCost;
    console.log(`[sweep] Stage 4 SCORE: ${scored.length} articles scored`);

    // Stage 5: STORE + BROADCAST
    eventBus.emit("sweep:progress", { jobId: job.id, phase: "store", count: scored.length });
    articlesRepo.insertBatch(scored);

    // Broadcast new articles via WebSocket
    eventBus.emit("article:batch", scored);

    // Check for flash-worthy articles (score >= threshold) — auto-generate flash digest
    const flashArticles = scored.filter(a => a.score >= config.flashScoreThreshold);
    if (flashArticles.length > 0) {
      console.log(`[sweep] ${flashArticles.length} flash-worthy articles (score >= ${config.flashScoreThreshold}) — triggering flash digest`);
      // Fire and forget — don't block sweep completion
      generateDigest("flash").catch(err => {
        console.error(`[sweep] Flash digest generation failed:`, err instanceof Error ? err.message : err);
      });
    }

    console.log(`[sweep] Stage 5 STORE: ${scored.length} articles persisted to SQLite`);

  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    job.errors.push(errMsg);
    console.error(`[sweep] ERROR: ${errMsg}`);
    eventBus.emit("sweep:error", { jobId: job.id, error: errMsg });
  }

  job.completedAt = new Date().toISOString();
  jobsRepo.update(job);
  eventBus.emit("sweep:completed", job);
  sweepInProgress = false;

  console.log(`[sweep] ═══ Sweep complete: ${job.articlesScored} articles scored, $${job.llmCostUsd.toFixed(4)} LLM cost ═══\n`);
  return job;
}
