import { writeFileSync } from 'node:fs';
import path from 'node:path';
import type { DB } from '@main/db/client';
import { accounts, balanceSnapshots, categories, goals, transactions } from '@main/db/schema';

type Row = Record<string, unknown>;

function escape(v: unknown): string {
  if (v === null || v === undefined) return '';
  const s = String(v);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replaceAll('"', '""')}"`;
  }
  return s;
}

/**
 * G5 修订: drizzle's `.select().from(table)` returns rows with camelCase keys
 * (TS-side mapping). Exported CSV headers are camelCase by design — matches
 * domain types. If raw SQLite snake_case is ever needed, add explicit aliasing.
 */
function rowsToCsv(rows: Row[]): string {
  if (rows.length === 0) return '';
  const first = rows[0]!;
  const headers = Object.keys(first);
  const head = headers.join(',');
  const body = rows.map((r) => headers.map((h) => escape(r[h])).join(',')).join('\n');
  return `${head}\n${body}`;
}

export type CsvTable = 'accounts' | 'categories' | 'transactions' | 'snapshots' | 'goals';

export interface CsvExportFile {
  table: CsvTable;
  path: string;
  rowCount: number;
}

export interface CsvExportResult {
  outputDir: string;
  files: CsvExportFile[];
}

export function exportToCsv(
  db: DB,
  input: { outputDir: string; tables: CsvTable[] },
): CsvExportResult {
  const map = {
    accounts: { table: accounts, name: 'accounts.csv' },
    categories: { table: categories, name: 'categories.csv' },
    transactions: { table: transactions, name: 'transactions.csv' },
    snapshots: { table: balanceSnapshots, name: 'snapshots.csv' },
    goals: { table: goals, name: 'goals.csv' },
  } as const;
  const files: CsvExportFile[] = [];
  for (const key of input.tables) {
    const { table, name } = map[key];
    const rows = db.select().from(table).all() as Row[];
    const filePath = path.join(input.outputDir, name);
    writeFileSync(filePath, rowsToCsv(rows), 'utf-8');
    files.push({ table: key, path: filePath, rowCount: rows.length });
  }
  return { outputDir: input.outputDir, files };
}
