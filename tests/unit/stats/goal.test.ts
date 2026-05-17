import { describe, it, expect } from 'vitest';
import {
  goalProgress,
  expectedNetWorth,
  goalGap,
  averageMonthlyGrowth,
  requiredMonthlyGrowth,
  predictEta,
} from '@shared/stats/goal';

const goal = {
  startNetWorth: 50000000,
  targetNetWorth: 100000000,
  startDate: '2025-01-01',
  targetDate: '2028-12-31',
};

describe('goalProgress', () => {
  it('当前日期在起始与目标中间', () => {
    const p = goalProgress({ ...goal, asOf: '2026-05-14' });
    expect(p).toBeGreaterThan(0.33);
    expect(p).toBeLessThan(0.35);
  });
  it('早于起始 → 0', () => {
    expect(goalProgress({ ...goal, asOf: '2024-01-01' })).toBe(0);
  });
  it('晚于目标 → 1', () => {
    expect(goalProgress({ ...goal, asOf: '2030-01-01' })).toBe(1);
  });
});

describe('expectedNetWorth', () => {
  it('起点等于 startNetWorth', () => {
    expect(expectedNetWorth({ ...goal, asOf: '2025-01-01' })).toBe(50000000);
  });
  it('终点等于 targetNetWorth', () => {
    expect(expectedNetWorth({ ...goal, asOf: '2028-12-31' })).toBe(100000000);
  });
});

describe('goalGap', () => {
  it('= 当前 − 应达', () => {
    expect(goalGap(70000000, 65000000)).toBe(5000000);
  });
});

describe('averageMonthlyGrowth', () => {
  it('给最近 4 个月末数据，N=3 → (latest - 3MonthsAgo)/3', () => {
    const trend = [
      { monthKey: '2026-02', actual: 600 },
      { monthKey: '2026-03', actual: 620 },
      { monthKey: '2026-04', actual: 660 },
      { monthKey: '2026-05', actual: 690 },
    ];
    expect(averageMonthlyGrowth(trend, 3)).toBe(30);
  });
  it('历史不足返回 null', () => {
    expect(averageMonthlyGrowth([{ monthKey: '2026-05', actual: 100 }], 3)).toBeNull();
  });
  it('某月 actual=null 视为该月点不可用，缩到最大可用 N', () => {
    const trend = [
      { monthKey: '2026-03', actual: null },
      { monthKey: '2026-04', actual: 660 },
      { monthKey: '2026-05', actual: 690 },
    ];
    expect(averageMonthlyGrowth(trend, 3)).toBe(30);
  });
});

describe('requiredMonthlyGrowth', () => {
  it('正常计算', () => {
    expect(
      requiredMonthlyGrowth({
        targetNetWorth: 1000,
        currentNetWorth: 800,
        targetDate: '2027-01-01',
        asOf: '2026-01-01',
      }),
    ).toBeCloseTo(200 / 12, 1);
  });
  it('目标已过期：剩余月数 ≤ 0 → 返回剩余差额（一次性应补的金额）', () => {
    expect(
      requiredMonthlyGrowth({
        targetNetWorth: 1000,
        currentNetWorth: 800,
        targetDate: '2024-01-01',
        asOf: '2026-01-01',
      }),
    ).toBe(200);
  });
});

describe('predictEta', () => {
  it('正常增长 → 精确日期 (ceil(30M/1.1M)=28 个月 → 2028-09-14)', () => {
    const eta = predictEta({
      currentNetWorth: 70000000,
      targetNetWorth: 100000000,
      averageMonthlyGrowth: 1100000,
      asOf: '2026-05-14',
    });
    expect(eta).toBe('2028-09-14');
  });
  it('增长 ≤ 0 → null（无法达成）', () => {
    expect(
      predictEta({
        currentNetWorth: 70000000,
        targetNetWorth: 100000000,
        averageMonthlyGrowth: 0,
        asOf: '2026-05-14',
      }),
    ).toBeNull();
    expect(
      predictEta({
        currentNetWorth: 70000000,
        targetNetWorth: 100000000,
        averageMonthlyGrowth: -100,
        asOf: '2026-05-14',
      }),
    ).toBeNull();
  });
  it('已达成 → null（UI 由 achieved 状态接管展示）', () => {
    expect(
      predictEta({
        currentNetWorth: 100000000,
        targetNetWorth: 100000000,
        averageMonthlyGrowth: 100,
        asOf: '2026-05-14',
      }),
    ).toBeNull();
  });
});
