import { describe, it, expect } from 'vitest';
import { tmpdir } from 'node:os';
import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { makeDb, seedPresets } from './_helpers';
import { exportToCsv } from '@main/repo/csv';
import { createCategory } from '@main/repo/categories';

describe('csv export', () => {
  it('导出 5 张表到指定目录，文件含表头', () => {
    const db = makeDb();
    seedPresets(db);
    const dir = mkdtempSync(path.join(tmpdir(), 'pf-csv-'));
    const result = exportToCsv(db, {
      outputDir: dir,
      tables: ['accounts', 'categories', 'transactions', 'snapshots', 'goals'],
    });
    expect(result.files).toHaveLength(5);
    for (const f of result.files) {
      expect(existsSync(f.path)).toBe(true);
      const content = readFileSync(f.path, 'utf-8');
      // Either a non-empty file with a header line, or empty (no rows).
      if (content.length > 0) {
        expect(content.split('\n')[0]).toMatch(/,/);
      }
    }
    const catFile = result.files.find((f) => f.table === 'categories')!;
    const catLines = readFileSync(catFile.path, 'utf-8').trim().split('\n');
    expect(catLines.length).toBe(6); // 5 presets + header
    expect(catFile.rowCount).toBe(5);
  });

  it('CSV escape：含逗号、引号、换行的字段被引用并转义', () => {
    const db = makeDb();
    seedPresets(db);
    // Use a custom category with a comma in the name to exercise escape.
    createCategory(db, { name: 'A,"B"\nC', kind: 'asset' });
    const dir = mkdtempSync(path.join(tmpdir(), 'pf-csv-'));
    const result = exportToCsv(db, { outputDir: dir, tables: ['categories'] });
    const content = readFileSync(result.files[0]!.path, 'utf-8');
    // Verify the escaped field appears at least once (with doubled quote)
    expect(content).toContain('"A,""B""\nC"');
  });

  it('rowCount 与实际行数一致', () => {
    const db = makeDb();
    seedPresets(db);
    const dir = mkdtempSync(path.join(tmpdir(), 'pf-csv-'));
    const result = exportToCsv(db, {
      outputDir: dir,
      tables: ['categories', 'accounts'],
    });
    const cats = result.files.find((f) => f.table === 'categories');
    const accts = result.files.find((f) => f.table === 'accounts');
    expect(cats!.rowCount).toBe(5);
    expect(accts!.rowCount).toBe(0); // no accounts seeded
  });
});
