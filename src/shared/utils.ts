// shared/utils.ts — Common utilities for Intel Hub

/**
 * Generate a unique ID (timestamp + random hex)
 */
export function generateId(): string {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 10);
  return `${ts}-${rand}`;
}

/**
 * SimHash fingerprinting for near-duplicate detection.
 * Produces a 64-bit hash as hex string from text content.
 */
export function simHash(text: string): string {
  const tokens = text.toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .split(/\s+/)
    .filter(t => t.length > 2);

  const bits = 64;
  const v = new Array(bits).fill(0);

  for (const token of tokens) {
    const hash = fnv1a64(token);
    for (let i = 0; i < bits; i++) {
      if ((hash >> BigInt(i)) & 1n) {
        v[i]++;
      } else {
        v[i]--;
      }
    }
  }

  let result = 0n;
  for (let i = 0; i < bits; i++) {
    if (v[i] > 0) {
      result |= (1n << BigInt(i));
    }
  }

  return result.toString(16).padStart(16, "0");
}

/**
 * FNV-1a 64-bit hash
 */
function fnv1a64(str: string): bigint {
  let hash = 14695981039346656037n;
  for (let i = 0; i < str.length; i++) {
    hash ^= BigInt(str.charCodeAt(i));
    hash = (hash * 1099511628211n) & 0xFFFFFFFFFFFFFFFFn;
  }
  return hash;
}

/**
 * Hamming distance between two SimHash hex strings
 */
export function hammingDistance(a: string, b: string): number {
  const x = BigInt("0x" + a);
  const y = BigInt("0x" + b);
  let diff = x ^ y;
  let count = 0;
  while (diff > 0n) {
    count += Number(diff & 1n);
    diff >>= 1n;
  }
  return count;
}

/**
 * URL normalization for dedup
 */
export function normalizeUrl(url: string): string {
  try {
    const u = new URL(url);
    u.hash = "";
    u.searchParams.delete("utm_source");
    u.searchParams.delete("utm_medium");
    u.searchParams.delete("utm_campaign");
    u.searchParams.delete("utm_content");
    u.searchParams.delete("utm_term");
    u.searchParams.delete("ref");
    u.searchParams.delete("source");
    return u.toString().replace(/\/+$/, "");
  } catch {
    return url.replace(/\/+$/, "");
  }
}

/**
 * Parse JSON from LLM output — handles markdown fences and partial JSON
 */
export function parseJsonSafe<T>(text: string): T | null {
  // Strip markdown code fences
  let cleaned = text.replace(/```(?:json)?\s*/gi, "").replace(/```/g, "").trim();

  // Strip <think> blocks
  if (cleaned.includes("</think>")) {
    cleaned = cleaned.replace(/<think>[\s\S]*?<\/think>\s*/g, "").trim();
  }

  // Try direct parse
  try {
    return JSON.parse(cleaned) as T;
  } catch { /* fallthrough */ }

  // Try to find JSON array or object
  const arrayMatch = cleaned.match(/\[[\s\S]*\]/);
  if (arrayMatch) {
    try { return JSON.parse(arrayMatch[0]) as T; } catch { /* fallthrough */ }
  }

  const objMatch = cleaned.match(/\{[\s\S]*\}/);
  if (objMatch) {
    try { return JSON.parse(objMatch[0]) as T; } catch { /* fallthrough */ }
  }

  return null;
}

/**
 * Sleep for given milliseconds
 */
export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Format date as ISO string in ET timezone
 */
export function nowET(): string {
  return new Date().toLocaleString("en-US", { timeZone: "America/New_York" });
}

/**
 * Truncate text to max length with ellipsis
 */
export function truncate(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return text.slice(0, maxLen - 3) + "...";
}

/**
 * Concurrency limiter — prevents overwhelming external APIs
 */
export class Throttle {
  private queue: Array<() => void> = [];
  private active = 0;
  private lastCallTime = 0;

  constructor(
    private readonly maxConcurrent: number = 6,
    private readonly minDelayMs: number = 200,
  ) {}

  async acquire(): Promise<void> {
    while (this.active >= this.maxConcurrent) {
      await new Promise<void>(resolve => this.queue.push(resolve));
    }
    this.active++;
    const now = Date.now();
    const wait = Math.max(0, this.lastCallTime + this.minDelayMs - now);
    if (wait > 0) await sleep(wait);
    this.lastCallTime = Date.now();
  }

  release(): void {
    this.active--;
    if (this.queue.length > 0) this.queue.shift()!();
  }
}
