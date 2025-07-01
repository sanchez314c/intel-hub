// tracking/cost-tracker.ts — LLM API cost tracking

import { eventBus } from "../shared/events.js";
import { llmCostsRepo } from "../db/repositories.js";

export interface CostEntry {
  providerId: string;
  modelId: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  timestamp: number;
  requestType: string;
}

const MODEL_PRICING: Record<string, { input: number; output: number }> = {
  // Groq (free tier)
  "llama-3.3-70b-versatile": { input: 0.59, output: 0.79 },
  "llama-3.1-8b-instant": { input: 0.05, output: 0.08 },
  // DeepSeek
  "deepseek-chat": { input: 0.14, output: 0.28 },
  // GLM (flat-rate subscription)
  "glm-5": { input: 0, output: 0 },
  "glm-4": { input: 0, output: 0 },
  // Mistral
  "mistral-large-latest": { input: 2.00, output: 6.00 },
  "mistral-small-latest": { input: 0.20, output: 0.60 },
};

const DEFAULT_PRICING = { input: 1.00, output: 3.00 };

class CostTracker {
  private sessionEntries: CostEntry[] = [];
  private startTime = Date.now();

  getPricing(providerId: string, modelId: string): { input: number; output: number } {
    if (MODEL_PRICING[modelId]) return MODEL_PRICING[modelId];
    if (providerId === "glm") return { input: 0, output: 0 };
    if (providerId === "groq") return { input: 0.20, output: 0.20 };
    return DEFAULT_PRICING;
  }

  recordCost(providerId: string, modelId: string, inputTokens: number, outputTokens: number, requestType = "classify"): number {
    const pricing = this.getPricing(providerId, modelId);
    const costUsd = (inputTokens / 1_000_000) * pricing.input + (outputTokens / 1_000_000) * pricing.output;

    this.sessionEntries.push({ providerId, modelId, inputTokens, outputTokens, costUsd, timestamp: Date.now(), requestType });

    // Persist to SQLite
    llmCostsRepo.insert(providerId, modelId, inputTokens, outputTokens, costUsd, requestType);

    console.log(`[cost] ${providerId}/${modelId}: ${inputTokens} in + ${outputTokens} out = $${costUsd.toFixed(6)}`);

    eventBus.emit("cost:update", {
      providerId, modelId, costUsd,
      totalCostUsd: this.getSessionTotal(),
    });

    return costUsd;
  }

  getSessionTotal(): number {
    return this.sessionEntries.reduce((sum, e) => sum + e.costUsd, 0);
  }

  getSessionEntries(): CostEntry[] {
    return [...this.sessionEntries];
  }
}

export const costTracker = new CostTracker();
