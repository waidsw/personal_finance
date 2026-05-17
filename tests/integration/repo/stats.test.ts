import { describe, it, expect } from 'vitest';
import { makeDb, seedPresets } from './_helpers';
import { createAccount, archiveAccount } from '@main/repo/accounts';
import { listCategories } from '@main/repo/categories';
import { recordBalance } from '@main/repo/snapshots';
import { createGoal } from '@main/repo/goals';
import { getDashboardStats, getGoalDetail } from '@main/repo/stats';

describe('stats aggregator', () => {
  it('getDashboardStats 无目标无账户：no_goal + 空结构', () => {
    const db = makeDb();
    seedPresets(db);
    const stats = getDashboardStats(db, { monthKey: '2026-05' });
    expect(stats.totalAssets).toBe(0);
    expect(stats.totalLiabilities).toBe(0);
    expect(stats.netWorth).toBe(0);
    expect(stats.badge.kind).toBe('no_goal');
    expect(stats.goalSummary).toBeNull();
  });

  it('getDashboardStats 简化场景：on_track 状态徽章', () => {
    const db = makeDb();
    seedPresets(db);
    const cash = listCategories(db).find((c) => c.name === '现金')!.id;

    const A = createAccount(db, {
      name: 'A',
      categoryId: cash,
      initialBalance: 50000_00 * 100,
      balanceDate: '2025-01-01',
      note: null,
    });
    recordBalance(db, {
      accountId: A.id,
      balance: 60000_00 * 100,
      snapshotDate: '2025-06-30',
      note: null,
    });
    recordBalance(db, {
      accountId: A.id,
      balance: 68000_00 * 100,
      snapshotDate: '2026-05-14',
      note: null,
    });

    createGoal(db, {
      startNetWorth: 50000_00 * 100,
      targetNetWorth: 100000_00 * 100,
      startDate: '2025-01-01',
      targetDate: '2028-12-31',
    });

    const stats = getDashboardStats(db, { monthKey: '2026-05' });
    expect(stats.totalAssets).toBe(68000_00 * 100);
    expect(stats.netWorth).toBe(68000_00 * 100);
    expect(stats.badge.kind).toBe('on_track');
    expect(stats.goalSummary).not.toBeNull();
  });

  it('getGoalDetail 含 milestones 与 averageMonthlyGrowth', () => {
    const db = makeDb();
    seedPresets(db);
    const cash = listCategories(db).find((c) => c.name === '现金')!.id;
    const A = createAccount(db, {
      name: 'A',
      categoryId: cash,
      initialBalance: 1000_00,
      balanceDate: '2025-01-01',
      note: null,
    });
    recordBalance(db, {
      accountId: A.id,
      balance: 2000_00,
      snapshotDate: '2026-05-14',
      note: null,
    });
    createGoal(db, {
      startNetWorth: 1000_00,
      targetNetWorth: 5000_00,
      startDate: '2025-01-01',
      targetDate: '2030-01-01',
    });
    const detail = getGoalDetail(db, { monthKey: '2026-05' });
    expect(detail.milestones.start.netWorth).toBe(1000_00);
    expect(detail.milestones.target.netWorth).toBe(5000_00);
    expect(detail.milestones.half.netWorth).toBe(3000_00);
  });

  // G4 boundary tests
  it('halfReached: 当前 < 半程 → false', () => {
    const db = makeDb();
    seedPresets(db);
    const cash = listCategories(db).find((c) => c.name === '现金')!.id;
    createAccount(db, {
      name: 'A',
      categoryId: cash,
      initialBalance: 1500_00,
      balanceDate: '2025-01-01',
      note: null,
    });
    createGoal(db, {
      startNetWorth: 1000_00,
      targetNetWorth: 5000_00,
      startDate: '2025-01-01',
      targetDate: '2030-01-01',
    });
    const detail = getGoalDetail(db, { monthKey: '2026-05' });
    expect(detail.milestones.halfReached).toBe(false);
  });

  it('halfReached: 当前 = 半程 → true', () => {
    const db = makeDb();
    seedPresets(db);
    const cash = listCategories(db).find((c) => c.name === '现金')!.id;
    createAccount(db, {
      name: 'A',
      categoryId: cash,
      initialBalance: 3000_00,
      balanceDate: '2025-01-01',
      note: null,
    });
    createGoal(db, {
      startNetWorth: 1000_00,
      targetNetWorth: 5000_00,
      startDate: '2025-01-01',
      targetDate: '2030-01-01',
    });
    const detail = getGoalDetail(db, { monthKey: '2026-05' });
    expect(detail.milestones.halfReached).toBe(true);
  });

  // G3 archived exclusion
  it('归档账户从 totalAssets / monthly 移除', () => {
    const db = makeDb();
    seedPresets(db);
    const cash = listCategories(db).find((c) => c.name === '现金')!.id;
    createAccount(db, {
      name: 'A',
      categoryId: cash,
      initialBalance: 10_000_00,
      balanceDate: '2026-01-01',
      note: null,
    });
    const B = createAccount(db, {
      name: 'B',
      categoryId: cash,
      initialBalance: 20_000_00,
      balanceDate: '2026-01-01',
      note: null,
    });
    archiveAccount(db, { id: B.id });
    const stats = getDashboardStats(db, { monthKey: '2026-05' });
    expect(stats.totalAssets).toBe(10_000_00);
    const last = stats.monthlyNetWorth[stats.monthlyNetWorth.length - 1];
    expect(last!.actual).toBe(10_000_00);
  });
});
