import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import { makeDb, seedPresets } from '../repo/_helpers';
import * as repo from '@main/repo/accounts';
import * as snaps from '@main/repo/snapshots';
import { listCategories } from '@main/repo/categories';
import { wrap } from '@main/ipc/register';
import { CreateAccountInput, UpdateBalanceInput } from '@shared/schemas';
import type { DB } from '@main/db/client';

const fakeEvent = {} as Electron.IpcMainInvokeEvent;

function setup(): { db: DB; cash: string } {
  const db = makeDb();
  seedPresets(db);
  const cash = listCategories(db).find((c) => c.name === '现金')!.id;
  return { db, cash };
}

describe('account handlers', () => {
  it('list + create 形成完整 round-trip', async () => {
    const { db, cash } = setup();
    const create = wrap(CreateAccountInput, async (input) => repo.createAccount(db, input));
    const list = wrap(z.object({ includeArchived: z.boolean() }), async (input) =>
      repo.listAccounts(db, input),
    );
    const c = await create(fakeEvent, {
      name: 'A',
      categoryId: cash,
      initialBalance: 1000,
      balanceDate: '2026-05-01',
      note: null,
    });
    expect(c.ok).toBe(true);
    const l = await list(fakeEvent, { includeArchived: false });
    expect(l.ok).toBe(true);
    if (l.ok) expect(l.data.length).toBe(1);
  });

  it('create 空名 → VALIDATION', async () => {
    const { db, cash } = setup();
    const create = wrap(CreateAccountInput, async (input) => repo.createAccount(db, input));
    const res = await create(fakeEvent, {
      name: '',
      categoryId: cash,
      initialBalance: 0,
      balanceDate: '2026-05-01',
      note: null,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe('VALIDATION');
  });

  it('create 不存在的 categoryId → NOT_FOUND', async () => {
    const { db } = setup();
    const create = wrap(CreateAccountInput, async (input) => repo.createAccount(db, input));
    const res = await create(fakeEvent, {
      name: 'A',
      categoryId: 'nope',
      initialBalance: 0,
      balanceDate: '2026-05-01',
      note: null,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe('NOT_FOUND');
  });

  it('archive 不存在 id → NOT_FOUND', async () => {
    const { db } = setup();
    const archive = wrap(z.object({ id: z.string().min(1) }), async (input) => {
      repo.archiveAccount(db, input);
    });
    const res = await archive(fakeEvent, { id: 'nope' });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe('NOT_FOUND');
  });

  it('updateBalance 写一条 snapshot 并刷新 account.balance', async () => {
    const { db, cash } = setup();
    const a = repo.createAccount(db, {
      name: 'A',
      categoryId: cash,
      initialBalance: 1000,
      balanceDate: '2026-05-01',
      note: null,
    });
    const updateBalance = wrap(UpdateBalanceInput, async (input) => snaps.recordBalance(db, input));
    const res = await updateBalance(fakeEvent, {
      accountId: a.id,
      balance: 2000,
      snapshotDate: '2026-05-14',
      note: null,
    });
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.data.balance).toBe(2000);
    const refreshed = repo.listAccounts(db, { includeArchived: false }).find((x) => x.id === a.id);
    expect(refreshed!.balance).toBe(2000);
    expect(refreshed!.lastBalanceUpdateAt).toBe('2026-05-14');
  });

  it('updateBalance 负余额 → VALIDATION', async () => {
    const { db, cash } = setup();
    const a = repo.createAccount(db, {
      name: 'A',
      categoryId: cash,
      initialBalance: 1000,
      balanceDate: '2026-05-01',
      note: null,
    });
    const updateBalance = wrap(UpdateBalanceInput, async (input) => snaps.recordBalance(db, input));
    const res = await updateBalance(fakeEvent, {
      accountId: a.id,
      balance: -1,
      snapshotDate: '2026-05-14',
      note: null,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe('VALIDATION');
  });

  it('snapshots 用 limit 排序 desc', async () => {
    const { db, cash } = setup();
    const a = repo.createAccount(db, {
      name: 'A',
      categoryId: cash,
      initialBalance: 1000,
      balanceDate: '2026-05-01',
      note: null,
    });
    snaps.recordBalance(db, {
      accountId: a.id,
      balance: 1500,
      snapshotDate: '2026-05-08',
      note: null,
    });
    snaps.recordBalance(db, {
      accountId: a.id,
      balance: 2000,
      snapshotDate: '2026-05-14',
      note: null,
    });
    const list = wrap(
      z.object({ accountId: z.string().min(1), limit: z.number().int().positive().max(50) }),
      async (input) => snaps.snapshotsForAccount(db, input),
    );
    const res = await list(fakeEvent, { accountId: a.id, limit: 2 });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data).toHaveLength(2);
      expect(res.data[0]!.snapshotDate).toBe('2026-05-14');
    }
  });

  it('snapshots limit > 50 → VALIDATION', async () => {
    const { db } = setup();
    const list = wrap(
      z.object({ accountId: z.string().min(1), limit: z.number().int().positive().max(50) }),
      async (input) => snaps.snapshotsForAccount(db, input),
    );
    const res = await list(fakeEvent, { accountId: 'whatever', limit: 999 });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe('VALIDATION');
  });
});
