// config.ts — Central configuration loaded from environment variables

import { config as dotenvConfig } from "dotenv";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
export const PROJECT_ROOT = resolve(__dirname, "..");

dotenvConfig({ path: resolve(PROJECT_ROOT, ".env") });

export const config = {
  // Server
  port: parseInt(process.env.WEB_PORT || "47391", 10),

  // SearXNG (self-hosted search)
  searxngUrl: process.env.SEARXNG_URL || "http://localhost:36694",

  // Alpaca (financial news)
  alpacaKeyId: process.env.ALPACA_API_KEY_ID || "",
  alpacaSecret: process.env.ALPACA_API_SECRET_KEY || "",

  // NewsAPI
  newsApiKey: process.env.NEWSAPI_KEY || "",

  // LLM Providers (fallback chain: Groq → DeepSeek → GLM → Mistral)
  groqApiKey: process.env.GROQ_API_KEY || "",
  deepseekApiKey: process.env.DEEPSEEK_API_KEY || "",
  zaiApiKey: process.env.ZAI_API_KEY || "",
  mistralApiKey: process.env.MISTRAL_API_KEY || "",

  // Sweep schedule
  sweepIntervalMs: parseInt(process.env.SWEEP_INTERVAL_MS || String(60 * 60 * 1000), 10), // 1 hour
  dailyDigestHour: parseInt(process.env.DAILY_DIGEST_HOUR || "6", 10), // 6 AM ET
  weeklyDigestDay: parseInt(process.env.WEEKLY_DIGEST_DAY || "0", 10), // Sunday
  flashScoreThreshold: parseInt(process.env.FLASH_SCORE_THRESHOLD || "9", 10),

  // Pipeline
  maxArticlesPerSweep: parseInt(process.env.MAX_ARTICLES_PER_SWEEP || "100", 10),
  classifyBatchSize: parseInt(process.env.CLASSIFY_BATCH_SIZE || "30", 10),
  dedupWindowHours: parseInt(process.env.DEDUP_WINDOW_HOURS || "72", 10),

  // Database
  dbPath: process.env.INTEL_DB_PATH || resolve(PROJECT_ROOT, "data", "intel-hub.db"),

  // RSS Feeds (comma-separated)
  rssFeeds: (process.env.RSS_FEEDS || [
    "https://techcrunch.com/feed/",
    "https://feeds.reuters.com/reuters/technologyNews",
    "https://www.coindesk.com/arc/outboundfeeds/rss/",
    "https://rss.arxiv.org/rss/cs.AI",
    "https://feeds.arstechnica.com/arstechnica/index",
    "https://www.theverge.com/rss/index.xml",
  ].join(",")).split(",").map(s => s.trim()).filter(Boolean),
} as const;
