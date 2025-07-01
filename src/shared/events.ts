// shared/events.ts — Typed event bus for Intel Hub

import { EventEmitter } from "node:events";
import type { ScoredArticle, Digest, CollectionJob, PipelineStats, SourceHealth } from "./types.js";

export interface IntelEvents {
  "article:new": (article: ScoredArticle) => void;
  "article:batch": (articles: ScoredArticle[]) => void;
  "digest:generated": (digest: Digest) => void;
  "sweep:started": (data: { jobId: string }) => void;
  "sweep:progress": (data: { jobId: string; phase: string; count: number }) => void;
  "sweep:completed": (job: CollectionJob) => void;
  "sweep:error": (data: { jobId: string; error: string }) => void;
  "source:health": (health: SourceHealth) => void;
  "stats:update": (stats: PipelineStats) => void;
  "cost:update": (data: { providerId: string; modelId: string; costUsd: number; totalCostUsd: number }) => void;
  "engine:started": () => void;
  "engine:stopped": () => void;
}

class TypedEventEmitter extends EventEmitter {
  override emit<K extends keyof IntelEvents>(event: K, ...args: Parameters<IntelEvents[K]>): boolean;
  override emit(event: string, ...args: unknown[]): boolean {
    return super.emit(event, ...args);
  }

  override on<K extends keyof IntelEvents>(event: K, listener: IntelEvents[K]): this;
  override on(event: string, listener: (...args: unknown[]) => void): this {
    return super.on(event, listener);
  }
}

export const eventBus = new TypedEventEmitter();
eventBus.setMaxListeners(50);
