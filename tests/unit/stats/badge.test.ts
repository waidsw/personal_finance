import { describe, it, expect } from 'vitest';
import { computeBadgeState } from '@shared/stats/badge';

describe('computeBadgeState', () => {
  it('无目标 → no_goal', () => {
    expect(
      computeBadgeState({
        currentNetWorth: 1000,
        goalTargetNetWorth: null,
        latestMonthGap: null,
        prevMonthGap: null,
      }),
    ).toEqual({ kind: 'no_goal' });
  });
  it('当前 ≥ 目标 → achieved', () => {
    expect(
      computeBadgeState({
        currentNetWorth: 1000,
        goalTargetNetWorth: 1000,
        latestMonthGap: 10,
        prevMonthGap: 5,
      }),
    ).toEqual({ kind: 'achieved' });
  });
  it('有目标但当月趋势点缺失 → no_data', () => {
    expect(
      computeBadgeState({
        currentNetWorth: 500,
        goalTargetNetWorth: 1000,
        latestMonthGap: null,
        prevMonthGap: null,
      }),
    ).toEqual({ kind: 'no_data' });
  });
  it('最新差距 ≥ 0 → on_track', () => {
    expect(
      computeBadgeState({
        currentNetWorth: 500,
        goalTargetNetWorth: 1000,
        latestMonthGap: 50,
        prevMonthGap: 30,
      }),
    ).toEqual({ kind: 'on_track', gap: 50 });
  });
  it('最新差距 < 0 且上一月 ≥ 0 → slight_drift', () => {
    expect(
      computeBadgeState({
        currentNetWorth: 500,
        goalTargetNetWorth: 1000,
        latestMonthGap: -50,
        prevMonthGap: 10,
      }),
    ).toEqual({ kind: 'slight_drift', gap: -50 });
  });
  it('最新差距 < 0 且上一月也 < 0 → major_drift', () => {
    expect(
      computeBadgeState({
        currentNetWorth: 500,
        goalTargetNetWorth: 1000,
        latestMonthGap: -50,
        prevMonthGap: -10,
      }),
    ).toEqual({ kind: 'major_drift', gap: -50 });
  });
  it('只有一个月历史且差距 < 0 → slight_drift', () => {
    expect(
      computeBadgeState({
        currentNetWorth: 500,
        goalTargetNetWorth: 1000,
        latestMonthGap: -50,
        prevMonthGap: null,
      }),
    ).toEqual({ kind: 'slight_drift', gap: -50 });
  });
});
