import { desc, eq } from 'drizzle-orm';
import { accounts, balanceSnapshots } from '@main/db/schema';
import type { DB } from '@main/db/client';
import type { BalanceSnapshot } from '@shared/domain';
import { newId } from '@shared/ids';

function mapSnap(row: typeof balanceSnapshots.$inferSelect): BalanceSnapshot {
  return {
    id: row.id,
    accountId: row.accountId,
    balance: row.balance,
    snapshotDate: row.snapshotDate,
    createdAt: row.createdAt,
  };
}

export function recordBalance(
  db: DB,
  input: { accountId: string; balance: number; snapshotDate: string; note: string | null },
): BalanceSnapshot {
  const acct = db.select().from(accounts).where(eq(accounts.id, input.accountId)).get();
  if (!acct) throw new Error('NOT_FOUND');

  const now = new Date().toISOString();
  const id = newId();
  // Atomic: snapshot insert + account.balance update must commit together
  // (plan B5 修订) — keep snapshot history and account-side derived state in sync.
  // Note: `input.note` is intentionally discarded (schema has no note column in v1).
  db.transaction((tx) => {
    tx.insert(balanceSnapshots)
      .values({
        id,
        accountId: input.accountId,
        balance: input.balance,
        snapshotDate: input.snapshotDate,
        createdAt: now,
      })
      .run();
    tx.update(accounts)
      .set({ balance: input.balance, lastBalanceUpdateAt: input.snapshotDate, updatedAt: now })
      .where(eq(accounts.id, input.accountId))
      .run();
  });
  const row = db.select().from(balanceSnapshots).where(eq(balanceSnapshots.id, id)).get();
  if (!row) throw new Error('NOT_FOUND');
  return mapSnap(row);
}

export function snapshotsForAccount(
  db: DB,
  input: { accountId: string; limit: number },
): BalanceSnapshot[] {
  const rows = db
    .select()
    .from(balanceSnapshots)
    .where(eq(balanceSnapshots.accountId, input.accountId))
    .orderBy(desc(balanceSnapshots.snapshotDate))
    .limit(input.limit)
    .all();
  return rows.map(mapSnap);
}

export function allSnapshots(db: DB): BalanceSnapshot[] {
  const rows = db.select().from(balanceSnapshots).all();
  return rows.map(mapSnap);
}
