// web/server.ts — Express + WebSocket server for Intel Hub

import express from "express";
import { createServer } from "node:http";
import { WebSocketServer, WebSocket } from "ws";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import type { Engine } from "../engine.js";
import { eventBus } from "../shared/events.js";
import { articlesRepo, digestsRepo, jobsRepo, llmCostsRepo } from "../db/repositories.js";
import { sourceRegistry } from "../sources/registry.js";
import { llmRegistry } from "../llm/registry.js";
import { runSweep, isSweeping } from "../pipeline/orchestrator.js";
import { generateDigest } from "../pipeline/synthesizer.js";
import type { TopicCategory } from "../shared/types.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export function startServer(engine: Engine, port: number): () => void {
  const app = express();
  app.use(express.json());
  app.use(express.static(resolve(__dirname, "public")));

  const server = createServer(app);
  const wss = new WebSocketServer({ server });

  // ═══ WebSocket ═══

  const clients = new Set<WebSocket>();

  wss.on("connection", (ws) => {
    clients.add(ws);
    // Send initial state
    ws.send(JSON.stringify({ type: "state", data: engine.getState() }));
    ws.on("close", () => clients.delete(ws));
    ws.on("error", (err) => {
      console.warn("[ws] Client error:", err.message);
      clients.delete(ws);
    });
  });

  function broadcast(type: string, data: unknown): void {
    const msg = JSON.stringify({ type, data });
    for (const ws of clients) {
      if (ws.readyState === WebSocket.OPEN) ws.send(msg);
    }
  }

  // Wire event bus to WebSocket broadcast
  eventBus.on("article:new", (article) => broadcast("article:new", article));
  eventBus.on("article:batch", (articles) => broadcast("article:batch", articles));
  eventBus.on("digest:generated", (digest) => broadcast("digest:generated", digest));
  eventBus.on("sweep:started", (data) => broadcast("sweep:started", data));
  eventBus.on("sweep:progress", (data) => broadcast("sweep:progress", data));
  eventBus.on("sweep:completed", (job) => broadcast("sweep:completed", job));
  eventBus.on("sweep:error", (data) => broadcast("sweep:error", data));
  eventBus.on("source:health", (health) => broadcast("source:health", health));
  eventBus.on("stats:update", (stats) => broadcast("stats:update", stats));
  eventBus.on("cost:update", (data) => broadcast("cost:update", data));

  // ═══ REST API ═══

  // State
  app.get("/api/state", (_req, res) => {
    res.json(engine.getState());
  });

  // Articles — paginated, filterable
  app.get("/api/articles", (req, res) => {
    const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 50, 1), 200);
    const offset = Math.max(parseInt(req.query.offset as string) || 0, 0);
    const topicsParam = req.query.topics as string;
    const topics = topicsParam ? topicsParam.split(",") as TopicCategory[] : undefined;

    const articles = articlesRepo.getRecent(limit, offset, topics);
    res.json({ articles, count: articles.length, offset, limit });
  });

  // Trending articles (24h, sorted by score)
  app.get("/api/articles/trending", (req, res) => {
    const limit = Math.min(parseInt(req.query.limit as string) || 20, 100);
    const articles = articlesRepo.getTrending(limit);
    res.json({ articles });
  });

  // Digests
  app.get("/api/digests", (req, res) => {
    const type = req.query.type as "daily" | "weekly" | "flash" | undefined;
    const limit = Math.min(parseInt(req.query.limit as string) || 20, 50);
    const digests = digestsRepo.getRecent(type, limit);
    res.json({ digests });
  });

  // Generate digest on demand
  app.post("/api/digests/generate", async (req, res) => {
    const rawType = req.body.type;
    const validTypes = ["daily", "weekly", "flash"] as const;
    if (rawType && !validTypes.includes(rawType)) {
      return res.status(400).json({ error: "Invalid digest type. Must be daily, weekly, or flash." });
    }
    const type = (rawType || "daily") as "daily" | "weekly" | "flash";
    try {
      const digest = await generateDigest(type);
      if (digest) {
        res.json({ digest });
      } else {
        res.json({ error: "No articles available for digest" });
      }
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Digest generation failed" });
    }
  });

  // Sources
  app.get("/api/sources", (_req, res) => {
    res.json({ sources: sourceRegistry.getHealth() });
  });

  // Manual sweep trigger
  app.post("/api/collect", async (_req, res) => {
    if (isSweeping()) {
      return res.status(409).json({ error: "Sweep already in progress" });
    }
    try {
      const job = await runSweep();
      res.json({ job });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Sweep failed" });
    }
  });

  // Stats
  app.get("/api/stats", (_req, res) => {
    res.json(engine.getState().stats);
  });

  // Costs
  app.get("/api/costs", (_req, res) => {
    res.json({
      total: llmCostsRepo.getTotalCost(),
      byProvider: llmCostsRepo.getByProvider(),
    });
  });

  // Jobs
  app.get("/api/jobs", (req, res) => {
    const limit = Math.min(parseInt(req.query.limit as string) || 20, 50);
    res.json({ jobs: jobsRepo.getRecent(limit) });
  });

  // Providers
  app.get("/api/providers", (_req, res) => {
    res.json({ providers: llmRegistry.getProviders().map(p => ({ id: p.id, name: p.name, model: p.model, enabled: p.enabled })) });
  });

  // SPA fallback — only for non-API routes
  app.get("*", (req, res) => {
    if (req.path.startsWith("/api/")) {
      return res.status(404).json({ error: "Not found" });
    }
    res.sendFile(resolve(__dirname, "public", "index.html"));
  });

  server.on("error", (err: NodeJS.ErrnoException) => {
    if (err.code === "EADDRINUSE") {
      console.error(`[server] Port ${port} is already in use. Set WEB_PORT in .env to a different port.`);
    } else {
      console.error(`[server] HTTP server error:`, err.message);
    }
    process.exit(1);
  });

  server.listen(port, () => {
    console.log(`[server] Dashboard: http://localhost:${port}`);
    console.log(`[server] WebSocket: ws://localhost:${port}`);
  });

  // Return a cleanup function for graceful shutdown
  return () => {
    wss.clients.forEach(ws => ws.terminate());
    server.close();
  };
}
