import { describe, it, expect } from 'vitest';
import { makeDb, seedPresets } from './_helpers';
import { createAccount } from '@main/repo/accounts';
import { listCategories } from '@main/repo/categories';
import {
  listTransactions,
  createTransaction,
  updateTransaction,
  deleteTransaction,
  monthSummary,
} from '@main/repo/transactions';
import type { DB } from '@main/db/client';

function setup(): { db: DB; A: string; B: string } {
  const db = makeDb();
  seedPresets(db);
  const cats = listCategories(db);
  const cash = cats.find((c) => c.name === '现金')!.id;
  const invest = cats.find((c) => c.name === '投资')!.id;
  const A = createAccount(db, {
    name: 'A',
    categoryId: cash,
    initialBalance: 0,
    balanceDate: '2026-05-01',
    note: null,
  });
  const B = createAccount(db, {
    name: 'B',
    categoryId: invest,
    initialBalance: 0,
    balanceDate: '2026-05-01',
    note: null,
  });
  return { db, A: A.id, B: B.id };
}

describe('transactions repo', () => {
  it('createTransaction(income) / list / delete', () => {
    const { db, A } = setup();
    const t = createTransaction(db, {
      type: 'income',
      amount: 25000_00,
      date: '2026-05-13',
      sourceAccountId: A,
      targetAccountId: null,
      note: '工资',
    });
    expect(listTransactions(db, {}).length).toBe(1);
    deleteTransaction(db, { id: t.id });
    expect(listTransactions(db, {}).length).toBe(0);
  });

  it('updateTransaction 修改字段并写回', () => {
    const { db, A } = setup();
    const t = createTransaction(db, {
      type: 'income',
      amount: 100,
      date: '2026-05-13',
      sourceAccountId: A,
      targetAccountId: null,
      note: null,
    });
    const updated = updateTransaction(db, {
      id: t.id,
      type: 'expense',
      amount: 200,
      date: '2026-05-14',
      sourceAccountId: A,
      targetAccountId: null,
      note: '改了',
    });
    expect(updated.type).toBe('expense');
    expect(updated.amount).toBe(200);
    expect(updated.date).toBe('2026-05-14');
    expect(updated.note).toBe('改了');
    expect(() =>
      updateTransaction(db, {
        id: 'missing',
        type: 'income',
        amount: 1,
        date: '2026-05-13',
        sourceAccountId: A,
        targetAccountId: null,
        note: null,
      }),
    ).toThrow('NOT_FOUND');
  });

  it('类型筛选', () => {
    const { db, A, B } = setup();
    createTransaction(db, {
      type: 'income',
      amount: 100,
      date: '2026-05-13',
      sourceAccountId: A,
      targetAccountId: null,
      note: null,
    });
    createTransaction(db, {
      type: 'expense',
      amount: 50,
      date: '2026-05-13',
      sourceAccountId: A,
      targetAccountId: null,
      note: null,
    });
    createTransaction(db, {
      type: 'transfer',
      amount: 30,
      date: '2026-05-13',
      sourceAccountId: A,
      targetAccountId: B,
      note: null,
    });
    expect(listTransactions(db, { type: 'income' }).length).toBe(1);
    expect(listTransactions(db, { type: 'transfer' }).length).toBe(1);
  });

  it('日期范围筛选', () => {
    const { db, A } = setup();
    createTransaction(db, {
      type: 'income',
      amount: 1,
      date: '2026-04-20',
      sourceAccountId: A,
      targetAccountId: null,
      note: null,
    });
    createTransaction(db, {
      type: 'income',
      amount: 1,
      date: '2026-05-10',
      sourceAccountId: A,
      targetAccountId: null,
      note: null,
    });
    expect(listTransactions(db, { from: '2026-05-01', to: '2026-05-31' }).length).toBe(1);
  });

  it('账户筛选（含转账目标方）', () => {
    const { db, A, B } = setup();
    createTransaction(db, {
      type: 'transfer',
      amount: 30,
      date: '2026-05-13',
      sourceAccountId: A,
      targetAccountId: B,
      note: null,
    });
    expect(listTransactions(db, { accountId: B }).length).toBe(1);
  });

  it('monthSummary 计算 income/expense/investment_return/transfer 总额和笔数', () => {
    const { db, A, B } = setup();
    createTransaction(db, {
      type: 'income',
      amount: 25000_00,
      date: '2026-05-13',
      sourceAccountId: A,
      targetAccountId: null,
      note: null,
    });
    createTransaction(db, {
      type: 'expense',
      amount: 4500_00,
      date: '2026-05-10',
      sourceAccountId: A,
      targetAccountId: null,
      note: null,
    });
    createTransaction(db, {
      type: 'investment_return',
      amount: 2050_00,
      date: '2026-05-01',
      sourceAccountId: B,
      targetAccountId: null,
      note: null,
    });
    createTransaction(db, {
      type: 'transfer',
      amount: 5000_00,
      date: '2026-05-13',
      sourceAccountId: A,
      targetAccountId: B,
      note: null,
    });
    const s = monthSummary(db, { monthKey: '2026-05' });
    expect(s.income).toBe(25000_00);
    expect(s.expense).toBe(4500_00);
    expect(s.investmentReturn).toBe(2050_00);
    expect(s.netFlow).toBe(25000_00 - 4500_00 + 2050_00);
    expect(s.transfer_count).toBe(1);
    expect(s.income_count).toBe(1);
    expect(s.expense_count).toBe(1);
    expect(s.investmentReturn_count).toBe(1);
  });

  it('monthSummary B4 半开区间：2 月（28 天）边界正确', () => {
    const { db, A } = setup();
    // 2026-02 is 28 days. Transaction on 2026-02-28 should be in February summary,
    // and on 2026-03-01 should NOT be.
    createTransaction(db, {
      type: 'income',
      amount: 100,
      date: '2026-02-28',
      sourceAccountId: A,
      targetAccountId: null,
      note: null,
    });
    createTransaction(db, {
      type: 'income',
      amount: 999,
      date: '2026-03-01',
      sourceAccountId: A,
      targetAccountId: null,
      note: null,
    });
    const feb = monthSummary(db, { monthKey: '2026-02' });
    expect(feb.income).toBe(100);
    expect(feb.income_count).toBe(1);
    const mar = monthSummary(db, { monthKey: '2026-03' });
    expect(mar.income).toBe(999);
  });
});
