import { describe, it, expect } from 'vitest';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import path from 'node:path';
import * as schema from '@main/db/schema';
import { ensurePresetCategories } from '@main/db/seed';
import type { DB } from '@main/db/client';

function makeDb(): DB {
  const sqlite = new Database(':memory:');
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: path.join(process.cwd(), 'drizzle/migrations') });
  return db;
}

describe('ensurePresetCategories', () => {
  it('首次调用插入 5 个类别', () => {
    const db = makeDb();
    ensurePresetCategories(db);
    const rows = db.select().from(schema.categories).all();
    expect(rows.map((r) => r.name).sort()).toEqual(['信用卡', '投资', '现金', '理财', '贷款']);
    expect(rows.every((r) => r.isPreset)).toBe(true);
  });
  it('多次调用幂等', () => {
    const db = makeDb();
    ensurePresetCategories(db);
    ensurePresetCategories(db);
    const rows = db.select().from(schema.categories).all();
    expect(rows.length).toBe(5);
  });
});
