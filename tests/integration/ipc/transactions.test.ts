import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import { makeDb, seedPresets } from '../repo/_helpers';
import { createAccount } from '@main/repo/accounts';
import { listCategories } from '@main/repo/categories';
import * as repo from '@main/repo/transactions';
import { wrap } from '@main/ipc/register';
import { CreateTransactionInput } from '@shared/schemas';
import type { DB } from '@main/db/client';

const fakeEvent = {} as Electron.IpcMainInvokeEvent;

function setup(): { db: DB; A: string; B: string } {
  const db = makeDb();
  seedPresets(db);
  const cash = listCategories(db).find((c) => c.name === '现金')!.id;
  const A = createAccount(db, {
    name: 'A',
    categoryId: cash,
    initialBalance: 0,
    balanceDate: '2026-05-01',
    note: null,
  });
  const B = createAccount(db, {
    name: 'B',
    categoryId: cash,
    initialBalance: 0,
    balanceDate: '2026-05-01',
    note: null,
  });
  return { db, A: A.id, B: B.id };
}

describe('transaction handlers', () => {
  it('create income 合法', async () => {
    const { db, A } = setup();
    const create = wrap(CreateTransactionInput, async (input) => repo.createTransaction(db, input));
    const res = await create(fakeEvent, {
      type: 'income',
      amount: 10000,
      date: '2026-05-13',
      sourceAccountId: A,
      targetAccountId: null,
      note: '工资',
    });
    expect(res.ok).toBe(true);
  });

  it('create transfer source === target → VALIDATION', async () => {
    const { db, A } = setup();
    const create = wrap(CreateTransactionInput, async (input) => repo.createTransaction(db, input));
    const res = await create(fakeEvent, {
      type: 'transfer',
      amount: 100,
      date: '2026-05-13',
      sourceAccountId: A,
      targetAccountId: A,
      note: null,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe('VALIDATION');
  });

  it('create transfer 缺 target → VALIDATION', async () => {
    const { db, A } = setup();
    const create = wrap(CreateTransactionInput, async (input) => repo.createTransaction(db, input));
    const res = await create(fakeEvent, {
      type: 'transfer',
      amount: 100,
      date: '2026-05-13',
      sourceAccountId: A,
      targetAccountId: null,
      note: null,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe('VALIDATION');
  });

  it('create income 带 target → VALIDATION（单账户事件不应有 target）', async () => {
    const { db, A, B } = setup();
    const create = wrap(CreateTransactionInput, async (input) => repo.createTransaction(db, input));
    const res = await create(fakeEvent, {
      type: 'income',
      amount: 100,
      date: '2026-05-13',
      sourceAccountId: A,
      targetAccountId: B,
      note: null,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe('VALIDATION');
  });

  it('create 未来日期 → VALIDATION', async () => {
    const { db, A } = setup();
    const create = wrap(CreateTransactionInput, async (input) => repo.createTransaction(db, input));
    const future = new Date(Date.now() + 24 * 3600 * 1000).toISOString().slice(0, 10);
    const res = await create(fakeEvent, {
      type: 'income',
      amount: 100,
      date: future,
      sourceAccountId: A,
      targetAccountId: null,
      note: null,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe('VALIDATION');
  });

  it('list 用 ListFilter', async () => {
    const { db, A } = setup();
    repo.createTransaction(db, {
      type: 'income',
      amount: 100,
      date: '2026-05-13',
      sourceAccountId: A,
      targetAccountId: null,
      note: null,
    });
    repo.createTransaction(db, {
      type: 'expense',
      amount: 50,
      date: '2026-05-13',
      sourceAccountId: A,
      targetAccountId: null,
      note: null,
    });
    const ListFilter = z.object({
      type: z.enum(['all', 'income', 'expense', 'investment_return', 'transfer']).optional(),
      from: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .optional(),
      to: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .optional(),
      accountId: z.string().min(1).optional(),
    });
    const list = wrap(ListFilter, async (input) => repo.listTransactions(db, input));
    const res = await list(fakeEvent, { type: 'income' });
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.data.length).toBe(1);
  });

  it('monthSummary 合法 monthKey', async () => {
    const { db, A } = setup();
    repo.createTransaction(db, {
      type: 'income',
      amount: 1000,
      date: '2026-05-13',
      sourceAccountId: A,
      targetAccountId: null,
      note: null,
    });
    const summary = wrap(z.object({ monthKey: z.string().regex(/^\d{4}-\d{2}$/) }), async (input) =>
      repo.monthSummary(db, input),
    );
    const res = await summary(fakeEvent, { monthKey: '2026-05' });
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.data.income).toBe(1000);
  });

  it('monthSummary 非法 monthKey → VALIDATION', async () => {
    const { db } = setup();
    const summary = wrap(z.object({ monthKey: z.string().regex(/^\d{4}-\d{2}$/) }), async (input) =>
      repo.monthSummary(db, input),
    );
    const res = await summary(fakeEvent, { monthKey: '2026-5' });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe('VALIDATION');
  });
});
