import { eq } from 'drizzle-orm';
import { goals } from '@main/db/schema';
import type { DB } from '@main/db/client';
import type { Goal } from '@shared/domain';
import { newId } from '@shared/ids';

function mapGoal(row: typeof goals.$inferSelect): Goal {
  return {
    id: row.id,
    startNetWorth: row.startNetWorth,
    targetNetWorth: row.targetNetWorth,
    startDate: row.startDate,
    targetDate: row.targetDate,
    isActive: row.isActive,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function getActiveGoal(db: DB): Goal | null {
  const row = db.select().from(goals).where(eq(goals.isActive, true)).get();
  return row ? mapGoal(row) : null;
}

export function createGoal(
  db: DB,
  input: {
    startNetWorth: number;
    targetNetWorth: number;
    startDate: string;
    targetDate: string;
  },
): Goal {
  const now = new Date().toISOString();
  const row = {
    id: newId(),
    startNetWorth: input.startNetWorth,
    targetNetWorth: input.targetNetWorth,
    startDate: input.startDate,
    targetDate: input.targetDate,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };
  // Atomic deactivate-then-insert (plan B5 修订). The partial unique index
  // `uniq_goal_active WHERE is_active = 1` would fire if we inserted before
  // demoting the previous active goal.
  db.transaction((tx) => {
    tx.update(goals).set({ isActive: false, updatedAt: now }).where(eq(goals.isActive, true)).run();
    tx.insert(goals).values(row).run();
  });
  return mapGoal(row);
}

export function updateGoal(
  db: DB,
  input: {
    id: string;
    startNetWorth: number;
    targetNetWorth: number;
    startDate: string;
    targetDate: string;
  },
): Goal {
  const existing = db.select().from(goals).where(eq(goals.id, input.id)).get();
  if (!existing) throw new Error('NOT_FOUND');

  const now = new Date().toISOString();
  db.update(goals)
    .set({
      startNetWorth: input.startNetWorth,
      targetNetWorth: input.targetNetWorth,
      startDate: input.startDate,
      targetDate: input.targetDate,
      updatedAt: now,
    })
    .where(eq(goals.id, input.id))
    .run();
  const row = db.select().from(goals).where(eq(goals.id, input.id)).get();
  if (!row) throw new Error('NOT_FOUND');
  return mapGoal(row);
}

export function deleteGoal(db: DB, input: { id: string }): void {
  db.delete(goals).where(eq(goals.id, input.id)).run();
}
