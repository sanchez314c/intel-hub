// scheduler/scheduler.ts — Sweep scheduler with digest triggers

import type { SchedulerConfig, SchedulerState } from "./types.js";
import { runSweep, isSweeping } from "../pipeline/orchestrator.js";
import { generateDigest } from "../pipeline/synthesizer.js";
import { config } from "../config.js";

export class Scheduler {
  private sweepTimer: ReturnType<typeof setInterval> | null = null;
  private digestCheckTimer: ReturnType<typeof setInterval> | null = null;
  private state: SchedulerState = {
    running: false,
    lastSweepAt: null,
    nextSweepAt: null,
    lastDailyDigestAt: null,
    lastWeeklyDigestAt: null,
    sweepCount: 0,
  };
  private config: SchedulerConfig;

  constructor() {
    this.config = {
      sweepIntervalMs: config.sweepIntervalMs,
      dailyDigestHour: config.dailyDigestHour,
      weeklyDigestDay: config.weeklyDigestDay,
      flashScoreThreshold: config.flashScoreThreshold,
    };
  }

  start(): void {
    if (this.state.running) return;
    this.state.running = true;

    console.log(`[scheduler] Starting — sweep every ${Math.round(this.config.sweepIntervalMs / 60000)}min, daily digest at ${this.config.dailyDigestHour}:00 ET`);

    // Schedule recurring sweeps
    this.state.nextSweepAt = new Date(Date.now() + this.config.sweepIntervalMs).toISOString();
    this.sweepTimer = setInterval(() => this.doSweep(), this.config.sweepIntervalMs);

    // Check for digest triggers every 5 minutes
    this.digestCheckTimer = setInterval(() => this.checkDigestTriggers(), 5 * 60 * 1000);

    // Run initial sweep immediately
    setTimeout(() => this.doSweep(), 3000);
  }

  stop(): void {
    this.state.running = false;
    if (this.sweepTimer) clearInterval(this.sweepTimer);
    if (this.digestCheckTimer) clearInterval(this.digestCheckTimer);
    this.sweepTimer = null;
    this.digestCheckTimer = null;
    console.log("[scheduler] Stopped");
  }

  getState(): SchedulerState {
    return { ...this.state };
  }

  private async doSweep(): Promise<void> {
    if (isSweeping()) {
      console.log("[scheduler] Sweep already in progress, skipping");
      return;
    }

    try {
      const job = await runSweep();
      this.state.lastSweepAt = job.completedAt || job.startedAt;
      this.state.nextSweepAt = new Date(Date.now() + this.config.sweepIntervalMs).toISOString();
      this.state.sweepCount++;
    } catch (err) {
      console.error("[scheduler] Sweep failed:", err instanceof Error ? err.message : err);
    }
  }

  private async checkDigestTriggers(): Promise<void> {
    const now = new Date();
    // Extract hour in ET (0-23)
    const etHour = parseInt(now.toLocaleString("en-US", { timeZone: "America/New_York", hour: "numeric", hour12: false }), 10);
    // Get day-of-week in ET by creating a date string and parsing the weekday index
    const etDateObj = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" }));
    const etDay = etDateObj.getDay();

    // Daily digest — trigger once per day at configured hour
    if (etHour === this.config.dailyDigestHour) {
      const today = now.toISOString().split("T")[0];
      if (this.state.lastDailyDigestAt?.startsWith(today)) return; // Already generated today

      console.log("[scheduler] Triggering daily digest...");
      try {
        await generateDigest("daily");
        this.state.lastDailyDigestAt = now.toISOString();
      } catch (err) {
        console.error("[scheduler] Daily digest failed:", err instanceof Error ? err.message : err);
      }
    }

    // Weekly digest — Sunday (ET) at configured hour
    if (etDay === this.config.weeklyDigestDay && etHour === this.config.dailyDigestHour) {
      // Use ISO week derived from ET date to uniquely identify each week
      const etDateForWeek = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" }));
      const startOfYear = new Date(etDateForWeek.getFullYear(), 0, 1);
      const weekNum = Math.ceil(((etDateForWeek.getTime() - startOfYear.getTime()) / 86400000 + startOfYear.getDay() + 1) / 7);
      const weekKey = `${etDateForWeek.getFullYear()}-W${weekNum}`;
      if (this.state.lastWeeklyDigestAt?.includes(weekKey)) return;

      console.log("[scheduler] Triggering weekly digest...");
      try {
        await generateDigest("weekly");
        this.state.lastWeeklyDigestAt = now.toISOString();
      } catch (err) {
        console.error("[scheduler] Weekly digest failed:", err instanceof Error ? err.message : err);
      }
    }
  }
}
