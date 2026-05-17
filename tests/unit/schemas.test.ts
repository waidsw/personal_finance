import { describe, it, expect } from 'vitest';
import {
  CreateCategoryInput,
  UpdateCategoryInput,
  CreateAccountInput,
  UpdateAccountInput,
  UpdateBalanceInput,
  CreateTransactionInput,
  CreateGoalInput,
} from '@shared/schemas';

describe('CreateCategoryInput', () => {
  it('接受合法输入', () => {
    expect(() => CreateCategoryInput.parse({ name: '现金', kind: 'asset' })).not.toThrow();
  });
  it('拒绝空名', () => {
    expect(() => CreateCategoryInput.parse({ name: '', kind: 'asset' })).toThrow();
  });
  it('拒绝未知 kind', () => {
    expect(() => CreateCategoryInput.parse({ name: 'x', kind: 'foo' })).toThrow();
  });
});

describe('UpdateCategoryInput', () => {
  it('接受仅 id 的输入', () => {
    expect(() => UpdateCategoryInput.parse({ id: 'c1' })).not.toThrow();
  });
  it('拒绝空 id', () => {
    expect(() => UpdateCategoryInput.parse({ id: '' })).toThrow();
  });
});

describe('CreateAccountInput', () => {
  it('接受合法输入', () => {
    expect(() =>
      CreateAccountInput.parse({
        name: '招行卡',
        categoryId: 'a',
        initialBalance: 0,
        balanceDate: '2026-05-14',
        note: null,
      }),
    ).not.toThrow();
  });
  it('拒绝负初始余额', () => {
    expect(() =>
      CreateAccountInput.parse({
        name: '招行卡',
        categoryId: 'a',
        initialBalance: -1,
        balanceDate: '2026-05-14',
        note: null,
      }),
    ).toThrow();
  });
  it('拒绝空字符串 categoryId', () => {
    expect(() =>
      CreateAccountInput.parse({
        name: '招行卡',
        categoryId: '',
        initialBalance: 0,
        balanceDate: '2026-05-14',
        note: null,
      }),
    ).toThrow();
  });
});

describe('UpdateAccountInput', () => {
  it('接受仅 id 的输入', () => {
    expect(() => UpdateAccountInput.parse({ id: 'a1' })).not.toThrow();
  });
  it('拒绝空字符串 categoryId', () => {
    expect(() => UpdateAccountInput.parse({ id: 'a1', categoryId: '' })).toThrow();
  });
});

describe('UpdateBalanceInput', () => {
  it('balance 必须 ≥ 0 整数', () => {
    expect(() =>
      UpdateBalanceInput.parse({
        accountId: 'a',
        balance: 100,
        snapshotDate: '2026-05-14',
        note: null,
      }),
    ).not.toThrow();
    expect(() =>
      UpdateBalanceInput.parse({
        accountId: 'a',
        balance: -1,
        snapshotDate: '2026-05-14',
        note: null,
      }),
    ).toThrow();
  });
});

describe('CreateTransactionInput', () => {
  it('收入只需要 sourceAccountId', () => {
    expect(() =>
      CreateTransactionInput.parse({
        type: 'income',
        amount: 100,
        date: '2026-05-14',
        sourceAccountId: 'a',
        targetAccountId: null,
        note: null,
      }),
    ).not.toThrow();
  });
  it('转账要求 sourceAccountId !== targetAccountId', () => {
    expect(() =>
      CreateTransactionInput.parse({
        type: 'transfer',
        amount: 100,
        date: '2026-05-14',
        sourceAccountId: 'a',
        targetAccountId: 'a',
        note: null,
      }),
    ).toThrow();
  });
  it('转账缺 target 报错', () => {
    expect(() =>
      CreateTransactionInput.parse({
        type: 'transfer',
        amount: 100,
        date: '2026-05-14',
        sourceAccountId: 'a',
        targetAccountId: null,
        note: null,
      }),
    ).toThrow();
  });
  it('amount 必须 > 0', () => {
    expect(() =>
      CreateTransactionInput.parse({
        type: 'income',
        amount: 0,
        date: '2026-05-14',
        sourceAccountId: 'a',
        targetAccountId: null,
        note: null,
      }),
    ).toThrow();
  });
  it('date 晚于今天报错', () => {
    const future = new Date(Date.now() + 24 * 3600 * 1000).toISOString().slice(0, 10);
    expect(() =>
      CreateTransactionInput.parse({
        type: 'income',
        amount: 100,
        date: future,
        sourceAccountId: 'a',
        targetAccountId: null,
        note: null,
      }),
    ).toThrow();
  });
});

describe('CreateGoalInput', () => {
  it('targetDate 必须晚于 startDate', () => {
    expect(() =>
      CreateGoalInput.parse({
        startNetWorth: 0,
        targetNetWorth: 100,
        startDate: '2026-01-01',
        targetDate: '2025-01-01',
      }),
    ).toThrow();
  });
  it('targetNetWorth 必须 > startNetWorth', () => {
    expect(() =>
      CreateGoalInput.parse({
        startNetWorth: 100,
        targetNetWorth: 100,
        startDate: '2026-01-01',
        targetDate: '2027-01-01',
      }),
    ).toThrow();
  });
});
