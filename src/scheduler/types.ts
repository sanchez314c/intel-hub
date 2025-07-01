// scheduler/types.ts — Scheduler types

export interface SchedulerConfig {
  sweepIntervalMs: number;
  dailyDigestHour: number;   // ET hour (0-23)
  weeklyDigestDay: number;   // 0=Sunday
  flashScoreThreshold: number;
}

export interface SchedulerState {
  running: boolean;
  lastSweepAt: string | null;
  nextSweepAt: string | null;
  lastDailyDigestAt: string | null;
  lastWeeklyDigestAt: string | null;
  sweepCount: number;
}
