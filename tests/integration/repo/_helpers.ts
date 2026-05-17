import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import path from 'node:path';
import * as schema from '@main/db/schema';
import { ensurePresetCategories } from '@main/db/seed';
import type { DB } from '@main/db/client';

export function makeDb(): DB {
  const sqlite = new Database(':memory:');
  sqlite.pragma('foreign_keys = ON');
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: path.join(process.cwd(), 'drizzle/migrations') });
  return db;
}

export function seedPresets(db: DB): void {
  ensurePresetCategories(db);
}
