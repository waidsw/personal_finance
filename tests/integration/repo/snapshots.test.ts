import { describe, it, expect } from 'vitest';
import { makeDb, seedPresets } from './_helpers';
import { createAccount, listAccounts } from '@main/repo/accounts';
import { listCategories } from '@main/repo/categories';
import { recordBalance, snapshotsForAccount, allSnapshots } from '@main/repo/snapshots';
import type { DB } from '@main/db/client';
import type { AccountWithKind } from '@shared/domain';

function setup(): { db: DB; a: AccountWithKind } {
  const db = makeDb();
  seedPresets(db);
  const cash = listCategories(db).find((c) => c.name === '现金')!.id;
  const a = createAccount(db, {
    name: 'A',
    categoryId: cash,
    initialBalance: 10000,
    balanceDate: '2026-05-01',
    note: null,
  });
  return { db, a };
}

describe('snapshots repo', () => {
  it('recordBalance 写一条快照并更新 account.balance / lastBalanceUpdateAt（原子）', () => {
    const { db, a } = setup();
    const snap = recordBalance(db, {
      accountId: a.id,
      balance: 12000,
      snapshotDate: '2026-05-14',
      note: null,
    });
    expect(snap.balance).toBe(12000);
    expect(snap.snapshotDate).toBe('2026-05-14');
    const snaps = snapshotsForAccount(db, { accountId: a.id, limit: 10 });
    expect(snaps).toHaveLength(2);
    expect(snaps[0]!.snapshotDate).toBe('2026-05-14');
    // Account balance + lastBalanceUpdateAt also updated atomically.
    const updated = listAccounts(db, { includeArchived: false }).find((x) => x.id === a.id);
    expect(updated!.balance).toBe(12000);
    expect(updated!.lastBalanceUpdateAt).toBe('2026-05-14');
  });

  it('snapshotsForAccount limit 生效，desc 排序', () => {
    const { db, a } = setup();
    recordBalance(db, { accountId: a.id, balance: 11000, snapshotDate: '2026-05-05', note: null });
    recordBalance(db, { accountId: a.id, balance: 12000, snapshotDate: '2026-05-10', note: null });
    recordBalance(db, { accountId: a.id, balance: 13000, snapshotDate: '2026-05-14', note: null });
    const snaps = snapshotsForAccount(db, { accountId: a.id, limit: 2 });
    expect(snaps).toHaveLength(2);
    expect(snaps[0]!.snapshotDate).toBe('2026-05-14');
    expect(snaps[1]!.snapshotDate).toBe('2026-05-10');
  });

  it('recordBalance 不存在的 accountId → NOT_FOUND', () => {
    const db = makeDb();
    expect(() =>
      recordBalance(db, {
        accountId: 'nope',
        balance: 100,
        snapshotDate: '2026-05-14',
        note: null,
      }),
    ).toThrow('NOT_FOUND');
  });

  it('allSnapshots 返回所有快照（用于趋势计算）', () => {
    const { db, a } = setup();
    recordBalance(db, { accountId: a.id, balance: 12000, snapshotDate: '2026-05-14', note: null });
    const all = allSnapshots(db);
    expect(all).toHaveLength(2);
    expect(all.every((s) => s.accountId === a.id)).toBe(true);
  });
});
