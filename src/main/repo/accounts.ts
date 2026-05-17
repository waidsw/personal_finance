import { eq, isNull, or } from 'drizzle-orm';
import { accounts, balanceSnapshots, categories, transactions } from '@main/db/schema';
import type { DB } from '@main/db/client';
import type { AccountWithKind } from '@shared/domain';
import { newId } from '@shared/ids';

function mapAccount(
  row: typeof accounts.$inferSelect,
  cat: typeof categories.$inferSelect,
): AccountWithKind {
  return {
    id: row.id,
    name: row.name,
    categoryId: row.categoryId,
    balance: row.balance,
    lastBalanceUpdateAt: row.lastBalanceUpdateAt,
    note: row.note,
    archivedAt: row.archivedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    categoryName: cat.name,
    kind: cat.kind,
  };
}

export function listAccounts(db: DB, input: { includeArchived: boolean }): AccountWithKind[] {
  const rows = db
    .select({ a: accounts, c: categories })
    .from(accounts)
    .innerJoin(categories, eq(accounts.categoryId, categories.id))
    .where(input.includeArchived ? undefined : isNull(accounts.archivedAt))
    .all();
  return rows.map((r) => mapAccount(r.a, r.c)).sort((x, y) => x.name.localeCompare(y.name));
}

export function createAccount(
  db: DB,
  input: {
    name: string;
    categoryId: string;
    initialBalance: number;
    balanceDate: string;
    note: string | null;
  },
): AccountWithKind {
  const cat = db.select().from(categories).where(eq(categories.id, input.categoryId)).get();
  if (!cat) throw new Error('NOT_FOUND');

  const now = new Date().toISOString();
  const id = newId();
  const row = {
    id,
    name: input.name,
    categoryId: input.categoryId,
    balance: input.initialBalance,
    lastBalanceUpdateAt: input.balanceDate,
    note: input.note,
    archivedAt: null as string | null,
    createdAt: now,
    updatedAt: now,
  };
  // Atomic: account + initial snapshot must commit together (plan B5 修订).
  db.transaction((tx) => {
    tx.insert(accounts).values(row).run();
    tx.insert(balanceSnapshots)
      .values({
        id: newId(),
        accountId: id,
        balance: input.initialBalance,
        snapshotDate: input.balanceDate,
        createdAt: now,
      })
      .run();
  });
  return mapAccount(row, cat);
}

export function updateAccount(
  db: DB,
  input: { id: string; name?: string; categoryId?: string; note?: string | null },
): AccountWithKind {
  const existing = db.select().from(accounts).where(eq(accounts.id, input.id)).get();
  if (!existing) throw new Error('NOT_FOUND');

  if (input.categoryId !== undefined) {
    const cat = db.select().from(categories).where(eq(categories.id, input.categoryId)).get();
    if (!cat) throw new Error('NOT_FOUND');
  }

  const now = new Date().toISOString();
  db.update(accounts)
    .set({
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
      ...(input.note !== undefined ? { note: input.note } : {}),
      updatedAt: now,
    })
    .where(eq(accounts.id, input.id))
    .run();

  const result = db
    .select({ a: accounts, c: categories })
    .from(accounts)
    .innerJoin(categories, eq(accounts.categoryId, categories.id))
    .where(eq(accounts.id, input.id))
    .get();
  if (!result) throw new Error('NOT_FOUND');
  return mapAccount(result.a, result.c);
}

export function archiveAccount(db: DB, input: { id: string }): void {
  const existing = db.select().from(accounts).where(eq(accounts.id, input.id)).get();
  if (!existing) throw new Error('NOT_FOUND');
  const now = new Date().toISOString();
  db.update(accounts)
    .set({ archivedAt: now, updatedAt: now })
    .where(eq(accounts.id, input.id))
    .run();
}

export function deleteAccount(db: DB, input: { id: string }): void {
  const snap = db
    .select()
    .from(balanceSnapshots)
    .where(eq(balanceSnapshots.accountId, input.id))
    .get();
  if (snap) throw new Error('CONFLICT');
  const txn = db
    .select()
    .from(transactions)
    .where(
      or(eq(transactions.sourceAccountId, input.id), eq(transactions.targetAccountId, input.id)),
    )
    .get();
  if (txn) throw new Error('CONFLICT');
  db.delete(accounts).where(eq(accounts.id, input.id)).run();
}
