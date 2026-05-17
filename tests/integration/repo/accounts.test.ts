import { describe, it, expect } from 'vitest';
import { makeDb, seedPresets } from './_helpers';
import {
  listAccounts,
  createAccount,
  updateAccount,
  archiveAccount,
  deleteAccount,
} from '@main/repo/accounts';
import { listCategories } from '@main/repo/categories';
import { balanceSnapshots } from '@main/db/schema';

describe('accounts repo', () => {
  it('createAccount 同时插入一条初始 BalanceSnapshot（原子）', () => {
    const db = makeDb();
    seedPresets(db);
    const cats = listCategories(db);
    const cash = cats.find((c) => c.name === '现金');
    expect(cash).toBeDefined();
    const a = createAccount(db, {
      name: '招行卡',
      categoryId: cash!.id,
      initialBalance: 25000_00,
      balanceDate: '2026-05-12',
      note: null,
    });
    expect(a.balance).toBe(25000_00);
    expect(a.kind).toBe('asset');
    expect(a.categoryName).toBe('现金');
    expect(a.lastBalanceUpdateAt).toBe('2026-05-12');
    const snaps = db.select().from(balanceSnapshots).all();
    expect(snaps).toHaveLength(1);
    expect(snaps[0]!.balance).toBe(25000_00);
    expect(snaps[0]!.snapshotDate).toBe('2026-05-12');
  });

  it('listAccounts 默认排除归档', () => {
    const db = makeDb();
    seedPresets(db);
    const cash = listCategories(db).find((c) => c.name === '现金')!.id;
    const a1 = createAccount(db, {
      name: 'A',
      categoryId: cash,
      initialBalance: 1,
      balanceDate: '2026-05-01',
      note: null,
    });
    const a2 = createAccount(db, {
      name: 'B',
      categoryId: cash,
      initialBalance: 1,
      balanceDate: '2026-05-01',
      note: null,
    });
    archiveAccount(db, { id: a2.id });
    const list1 = listAccounts(db, { includeArchived: false });
    expect(list1.map((a) => a.id)).toEqual([a1.id]);
    const list2 = listAccounts(db, { includeArchived: true });
    expect(list2.map((a) => a.id).sort()).toEqual([a1.id, a2.id].sort());
  });

  it('archiveAccount 设置 archivedAt 但保留数据', () => {
    const db = makeDb();
    seedPresets(db);
    const cash = listCategories(db).find((c) => c.name === '现金')!.id;
    const a = createAccount(db, {
      name: 'A',
      categoryId: cash,
      initialBalance: 100,
      balanceDate: '2026-05-01',
      note: null,
    });
    archiveAccount(db, { id: a.id });
    const all = listAccounts(db, { includeArchived: true });
    expect(all[0]!.archivedAt).not.toBeNull();
  });

  it('deleteAccount 有初始 snapshot → CONFLICT', () => {
    const db = makeDb();
    seedPresets(db);
    const cash = listCategories(db).find((c) => c.name === '现金')!.id;
    const a = createAccount(db, {
      name: 'A',
      categoryId: cash,
      initialBalance: 100,
      balanceDate: '2026-05-01',
      note: null,
    });
    expect(() => deleteAccount(db, { id: a.id })).toThrow('CONFLICT');
  });

  it('createAccount 不存在的 categoryId → NOT_FOUND', () => {
    const db = makeDb();
    expect(() =>
      createAccount(db, {
        name: 'X',
        categoryId: 'does-not-exist',
        initialBalance: 0,
        balanceDate: '2026-05-01',
        note: null,
      }),
    ).toThrow('NOT_FOUND');
  });

  it('updateAccount 改 name / categoryId 后返回 join 后的 categoryName + kind', () => {
    const db = makeDb();
    seedPresets(db);
    const cats = listCategories(db);
    const cash = cats.find((c) => c.name === '现金')!.id;
    const invest = cats.find((c) => c.name === '投资')!.id;
    const a = createAccount(db, {
      name: 'A',
      categoryId: cash,
      initialBalance: 1,
      balanceDate: '2026-05-01',
      note: null,
    });
    const upd = updateAccount(db, { id: a.id, name: 'A 改名', categoryId: invest });
    expect(upd.name).toBe('A 改名');
    expect(upd.categoryName).toBe('投资');
    expect(upd.kind).toBe('asset');
  });
});
