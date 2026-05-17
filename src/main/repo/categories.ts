import { and, eq, isNull } from 'drizzle-orm';
import { categories, accounts } from '@main/db/schema';
import type { DB } from '@main/db/client';
import type { Category } from '@shared/domain';
import { newId } from '@shared/ids';

function mapCategory(row: typeof categories.$inferSelect): Category {
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    isPreset: row.isPreset,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function listCategories(db: DB): Category[] {
  const rows = db.select().from(categories).orderBy(categories.name).all();
  return rows.map(mapCategory);
}

export function createCategory(
  db: DB,
  input: { name: string; kind: 'asset' | 'liability' },
): Category {
  const now = new Date().toISOString();
  const row = {
    id: newId(),
    name: input.name,
    kind: input.kind,
    isPreset: false,
    createdAt: now,
    updatedAt: now,
  };
  db.insert(categories).values(row).run();
  return mapCategory(row);
}

export function updateCategory(
  db: DB,
  input: { id: string; name?: string; kind?: 'asset' | 'liability' },
): Category {
  const existing = db.select().from(categories).where(eq(categories.id, input.id)).get();
  if (!existing) throw new Error('NOT_FOUND');
  // Preset categories are immutable beyond their seed values (v4 段 Task 3.3 follow-up).
  // Reject any rename or kind change against a preset row.
  if (existing.isPreset && (input.name !== undefined || input.kind !== undefined)) {
    throw new Error('CONFLICT');
  }
  const now = new Date().toISOString();
  db.update(categories)
    .set({
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.kind !== undefined ? { kind: input.kind } : {}),
      updatedAt: now,
    })
    .where(eq(categories.id, input.id))
    .run();
  const row = db.select().from(categories).where(eq(categories.id, input.id)).get();
  if (!row) throw new Error('NOT_FOUND');
  return mapCategory(row);
}

export function deleteCategory(db: DB, input: { id: string }): void {
  // Block delete when ANY un-archived account references this category.
  // Archived accounts also keep an FK to the category — SQLite's FK constraint
  // catches that case at the DELETE statement; surface both as CONFLICT.
  const blockingActive = db
    .select()
    .from(accounts)
    .where(and(eq(accounts.categoryId, input.id), isNull(accounts.archivedAt)))
    .get();
  if (blockingActive) throw new Error('CONFLICT');
  try {
    db.delete(categories).where(eq(categories.id, input.id)).run();
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg.includes('FOREIGN KEY') || msg.includes('foreign key')) {
      throw new Error('CONFLICT');
    }
    throw e;
  }
}
