import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import path from 'node:path';
import { app } from 'electron';
import type { DB } from './client';

export function runMigrations(db: DB): void {
  const migrationsFolder = app.isPackaged
    ? path.join(process.resourcesPath, 'drizzle/migrations')
    : path.join(process.cwd(), 'drizzle/migrations');
  migrate(db, { migrationsFolder });
}
