// llm/registry.ts — LLM provider registry with fallback chain

import type { LLMProvider, LLMResponse, ChatMessage, ChatCompletionResponse } from "./types.js";
import { config } from "../config.js";
import { costTracker } from "../tracking/cost-tracker.js";

const PROVIDER_DEFS: Array<{
  id: string;
  name: string;
  apiKey: string;
  defaultModel: string;
  baseUrl: string;
  timeoutMs: number;
}> = [
  { id: "groq", name: "Groq", apiKey: config.groqApiKey, defaultModel: "llama-3.3-70b-versatile", baseUrl: "https://api.groq.com/openai/v1", timeoutMs: 30000 },
  { id: "deepseek", name: "DeepSeek", apiKey: config.deepseekApiKey, defaultModel: "deepseek-chat", baseUrl: "https://api.deepseek.com", timeoutMs: 60000 },
  { id: "glm", name: "GLM (Z.AI)", apiKey: config.zaiApiKey, defaultModel: "glm-5", baseUrl: "https://api.z.ai/api/coding/paas/v4", timeoutMs: 120000 },
  { id: "mistral", name: "Mistral", apiKey: config.mistralApiKey, defaultModel: "mistral-large-latest", baseUrl: "https://api.mistral.ai/v1", timeoutMs: 60000 },
];

class LLMRegistry {
  private providers: LLMProvider[] = [];
  private fallbackChain: LLMProvider[] = [];

  constructor() {
    for (const def of PROVIDER_DEFS) {
      const provider: LLMProvider = {
        id: def.id,
        name: def.name,
        model: def.defaultModel,
        baseUrl: def.baseUrl,
        apiKey: def.apiKey,
        enabled: !!def.apiKey,
      };
      this.providers.push(provider);
      if (provider.enabled) this.fallbackChain.push(provider);
    }

    if (this.fallbackChain.length === 0) {
      console.warn("[llm] WARNING: No LLM providers configured! Classification and scoring will be disabled.");
    } else {
      console.log(`[llm] Fallback chain: ${this.fallbackChain.map(p => p.id).join(" → ")}`);
    }
  }

  hasProvider(): boolean {
    return this.fallbackChain.length > 0;
  }

  getProviders(): LLMProvider[] {
    return this.providers;
  }

  /**
   * Chat completion with automatic fallback chain.
   * Tries each provider in order until one succeeds.
   */
  async chatCompletion(
    messages: ChatMessage[],
    temperature = 0.3,
    maxTokens = 4096,
    jsonMode = false,
    requestType = "classify",
  ): Promise<LLMResponse> {
    if (this.fallbackChain.length === 0) {
      throw new Error("No LLM providers available");
    }

    const errors: string[] = [];

    for (const provider of this.fallbackChain) {
      try {
        return await this.callProvider(provider, messages, temperature, maxTokens, jsonMode, requestType);
      } catch (err) {
        const errMsg = `${provider.id}: ${err instanceof Error ? err.message : String(err)}`;
        errors.push(errMsg);
        console.warn(`[llm] ${errMsg} — trying next provider...`);
      }
    }

    throw new Error(`All LLM providers failed: ${errors.join("; ")}`);
  }

  private async callProvider(
    provider: LLMProvider,
    messages: ChatMessage[],
    temperature: number,
    maxTokens: number,
    jsonMode: boolean,
    requestType = "classify",
  ): Promise<LLMResponse> {
    const def = PROVIDER_DEFS.find(d => d.id === provider.id)!;

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${provider.apiKey}`,
    };

    const body: Record<string, unknown> = {
      model: provider.model,
      messages,
      temperature,
      max_tokens: maxTokens,
    };

    if (jsonMode && provider.id !== "glm") {
      body.response_format = { type: "json_object" };
    }

    // GLM needs stream: false
    if (provider.id === "glm") {
      body.stream = false;
      if (jsonMode) {
        body.response_format = { type: "json_object" };
      }
    }

    const res = await fetch(`${provider.baseUrl}/chat/completions`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(def.timeoutMs),
    });

    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`${provider.name} API ${res.status}: ${errBody.slice(0, 300)}`);
    }

    const data = await res.json() as ChatCompletionResponse;
    const msg = data.choices[0]?.message;

    // Track cost
    if (data.usage) {
      costTracker.recordCost(
        provider.id, provider.model,
        data.usage.prompt_tokens, data.usage.completion_tokens,
        requestType,
      );
    }

    // Strip <think> blocks
    let content = msg?.content || msg?.reasoning_content || "";
    if (content.includes("</think>")) {
      content = content.replace(/<think>[\s\S]*?<\/think>\s*/g, "").trim();
    }

    return {
      content,
      model: provider.model,
      provider: provider.id,
      usage: data.usage ? {
        promptTokens: data.usage.prompt_tokens,
        completionTokens: data.usage.completion_tokens,
        totalTokens: data.usage.total_tokens,
      } : undefined,
    };
  }
}

export const llmRegistry = new LLMRegistry();
