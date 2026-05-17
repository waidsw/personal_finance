import { describe, it, expect } from 'vitest';
import { monthlyNetWorth } from '@shared/stats/monthly';
import type { BalanceSnapshot } from '@shared/domain';

type Acc = { id: string; kind: 'asset' | 'liability'; archivedAt: string | null };

const months = ['2026-01', '2026-02', '2026-03'];

describe('monthlyNetWorth', () => {
  it('每月取每账户该月内最新快照求和；无快照沿用上一次', () => {
    const accounts: Acc[] = [
      { id: 'A', kind: 'asset', archivedAt: null },
      { id: 'B', kind: 'liability', archivedAt: null },
    ];
    const snapshots: BalanceSnapshot[] = [
      { id: '1', accountId: 'A', balance: 1000, snapshotDate: '2026-01-15', createdAt: '' },
      { id: '2', accountId: 'B', balance: 200, snapshotDate: '2026-01-15', createdAt: '' },
      { id: '3', accountId: 'A', balance: 1200, snapshotDate: '2026-02-20', createdAt: '' },
      { id: '4', accountId: 'B', balance: 250, snapshotDate: '2026-03-05', createdAt: '' },
    ];
    expect(monthlyNetWorth({ months, accounts, snapshots })).toEqual([
      { monthKey: '2026-01', actual: 800 },
      { monthKey: '2026-02', actual: 1000 },
      { monthKey: '2026-03', actual: 950 },
    ]);
  });

  it('账户在某月之前没快照视为 0', () => {
    const accounts: Acc[] = [
      { id: 'A', kind: 'asset', archivedAt: null },
      { id: 'B', kind: 'asset', archivedAt: null },
    ];
    const snapshots: BalanceSnapshot[] = [
      { id: '1', accountId: 'A', balance: 500, snapshotDate: '2026-02-10', createdAt: '' },
      { id: '2', accountId: 'B', balance: 300, snapshotDate: '2026-03-10', createdAt: '' },
    ];
    expect(monthlyNetWorth({ months, accounts, snapshots })).toEqual([
      { monthKey: '2026-01', actual: null },
      { monthKey: '2026-02', actual: 500 },
      { monthKey: '2026-03', actual: 800 },
    ]);
  });

  it('归档账户不参与', () => {
    const accounts: Acc[] = [
      { id: 'A', kind: 'asset', archivedAt: null },
      { id: 'Z', kind: 'asset', archivedAt: '2026-01-01T00:00:00Z' },
    ];
    const snapshots: BalanceSnapshot[] = [
      { id: '1', accountId: 'A', balance: 100, snapshotDate: '2026-01-15', createdAt: '' },
      { id: '2', accountId: 'Z', balance: 999, snapshotDate: '2026-01-15', createdAt: '' },
    ];
    expect(monthlyNetWorth({ months: ['2026-01'], accounts, snapshots })[0]!.actual).toBe(100);
  });

  it('所有账户都从未有过快照 → 每月 actual null', () => {
    expect(monthlyNetWorth({ months, accounts: [], snapshots: [] })).toEqual([
      { monthKey: '2026-01', actual: null },
      { monthKey: '2026-02', actual: null },
      { monthKey: '2026-03', actual: null },
    ]);
  });

  it('同账户同月多个快照取该月内最新（按 snapshotDate）', () => {
    const accounts: Acc[] = [{ id: 'A', kind: 'asset', archivedAt: null }];
    const snapshots: BalanceSnapshot[] = [
      { id: '1', accountId: 'A', balance: 100, snapshotDate: '2026-02-05', createdAt: '' },
      { id: '2', accountId: 'A', balance: 300, snapshotDate: '2026-02-28', createdAt: '' },
      { id: '3', accountId: 'A', balance: 200, snapshotDate: '2026-02-15', createdAt: '' },
    ];
    expect(monthlyNetWorth({ months: ['2026-02'], accounts, snapshots })).toEqual([
      { monthKey: '2026-02', actual: 300 },
    ]);
  });

  it('2 月（28 天）月末快照应归入 2 月而非被字符串比较误判', () => {
    const accounts: Acc[] = [{ id: 'A', kind: 'asset', archivedAt: null }];
    const snapshots: BalanceSnapshot[] = [
      { id: '1', accountId: 'A', balance: 500, snapshotDate: '2026-02-28', createdAt: '' },
    ];
    expect(monthlyNetWorth({ months: ['2026-02', '2026-03'], accounts, snapshots })).toEqual([
      { monthKey: '2026-02', actual: 500 },
      { monthKey: '2026-03', actual: 500 },
    ]);
  });
});
