import { app } from 'electron';
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';

export function userDataDir(): string {
  const dir = app.getPath('userData');
  mkdirSync(dir, { recursive: true });
  return dir;
}

export function dbPath(): string {
  return join(userDataDir(), 'personal-finance.db');
}

export function logsDir(): string {
  const dir = join(userDataDir(), 'logs');
  mkdirSync(dir, { recursive: true });
  return dir;
}
