// db/database.ts — SQLite connection manager singleton

import Database from "better-sqlite3";
import { dirname } from "node:path";
import { mkdirSync } from "node:fs";
import { config } from "../config.js";
import { runMigrations } from "./schema.js";

function createDatabase(): Database.Database {
  const dbDir = dirname(config.dbPath);
  mkdirSync(dbDir, { recursive: true });

  const instance = new Database(config.dbPath);
  runMigrations(instance);

  return instance;
}

export const db: Database.Database = createDatabase();

export function withTransaction<T>(fn: () => T): T {
  const transaction = db.transaction(fn);
  return transaction();
}
