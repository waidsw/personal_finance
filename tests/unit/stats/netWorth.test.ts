import { describe, it, expect } from 'vitest';
import { totalsByKind, netWorth, debtRatio } from '@shared/stats/netWorth';
import type { AccountWithKind } from '@shared/domain';

const make = (overrides: Partial<AccountWithKind>): AccountWithKind => ({
  id: 'a',
  name: 'x',
  categoryId: 'c',
  categoryName: 'c',
  kind: 'asset',
  balance: 0,
  lastBalanceUpdateAt: null,
  note: null,
  archivedAt: null,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  ...overrides,
});

describe('totalsByKind', () => {
  it('累加未归档资产和负债', () => {
    const accounts = [
      make({ id: '1', kind: 'asset', balance: 100 }),
      make({ id: '2', kind: 'asset', balance: 200 }),
      make({ id: '3', kind: 'liability', balance: 50 }),
      make({ id: '4', kind: 'asset', balance: 999, archivedAt: '2026-01-01T00:00:00Z' }),
    ];
    expect(totalsByKind(accounts)).toEqual({ totalAssets: 300, totalLiabilities: 50 });
  });
  it('空数组都是 0', () => {
    expect(totalsByKind([])).toEqual({ totalAssets: 0, totalLiabilities: 0 });
  });
});

describe('netWorth', () => {
  it('= 总资产 − 总负债', () => {
    expect(netWorth(1000, 200)).toBe(800);
  });
  it('可以为负', () => {
    expect(netWorth(100, 300)).toBe(-200);
  });
});

describe('debtRatio', () => {
  it('正常值', () => {
    expect(debtRatio(1000, 200)).toBeCloseTo(0.2);
  });
  it('总资产为 0 返回 null', () => {
    expect(debtRatio(0, 0)).toBeNull();
    expect(debtRatio(0, 100)).toBeNull();
  });
});
