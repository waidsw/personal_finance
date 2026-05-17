import { eq } from 'drizzle-orm';
import { categories } from './schema';
import type { DB } from './client';
import { newId } from '@shared/ids';

const PRESETS: ReadonlyArray<{ name: string; kind: 'asset' | 'liability' }> = [
  { name: '现金', kind: 'asset' },
  { name: '理财', kind: 'asset' },
  { name: '投资', kind: 'asset' },
  { name: '信用卡', kind: 'liability' },
  { name: '贷款', kind: 'liability' },
];

export function ensurePresetCategories(db: DB): void {
  const now = new Date().toISOString();
  for (const p of PRESETS) {
    const existing = db.select().from(categories).where(eq(categories.name, p.name)).get();
    if (existing) continue;
    db.insert(categories)
      .values({
        id: newId(),
        name: p.name,
        kind: p.kind,
        isPreset: true,
        createdAt: now,
        updatedAt: now,
      })
      .run();
  }
}
