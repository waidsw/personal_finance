import { describe, it, expect } from 'vitest';
import {
  toYmd,
  parseYmd,
  monthKey,
  monthStart,
  monthEnd,
  recentTwelveMonths,
  daysBetween,
  isFutureDate,
} from '@shared/dates';

describe('toYmd / parseYmd', () => {
  it('Date → YYYY-MM-DD', () => {
    expect(toYmd(new Date(2026, 4, 14))).toBe('2026-05-14');
  });
  it('YYYY-MM-DD → Date（本地午夜）', () => {
    const d = parseYmd('2026-05-14');
    expect(d.getFullYear()).toBe(2026);
    expect(d.getMonth()).toBe(4);
    expect(d.getDate()).toBe(14);
  });
});

describe('monthKey / monthStart / monthEnd', () => {
  it('monthKey 给出 YYYY-MM', () => {
    expect(monthKey(new Date(2026, 4, 14))).toBe('2026-05');
  });
  it('monthStart 是当月 1 号', () => {
    expect(toYmd(monthStart(new Date(2026, 4, 14)))).toBe('2026-05-01');
  });
  it('monthEnd 是当月最后一天', () => {
    expect(toYmd(monthEnd(new Date(2026, 4, 14)))).toBe('2026-05-31');
  });
  it('monthEnd 处理 2 月（非闰年）', () => {
    expect(toYmd(monthEnd(new Date(2026, 1, 14)))).toBe('2026-02-28');
  });
  it('monthEnd 处理 2 月（闰年）', () => {
    expect(toYmd(monthEnd(new Date(2028, 1, 14)))).toBe('2028-02-29');
  });
});

describe('recentTwelveMonths', () => {
  it('从给定日期回数 12 个 monthKey，最后一项 = 当月', () => {
    const months = recentTwelveMonths(new Date(2026, 4, 14));
    expect(months).toHaveLength(12);
    expect(months[0]).toBe('2025-06');
    expect(months[11]).toBe('2026-05');
  });
});

describe('daysBetween / isFutureDate', () => {
  it('daysBetween 算自然日差', () => {
    expect(daysBetween(parseYmd('2026-05-14'), parseYmd('2026-05-20'))).toBe(6);
  });
  it('isFutureDate 比较的是 YYYY-MM-DD（不看时间）', () => {
    const today = new Date(2026, 4, 14);
    expect(isFutureDate('2026-05-14', today)).toBe(false);
    expect(isFutureDate('2026-05-15', today)).toBe(true);
    expect(isFutureDate('2026-05-13', today)).toBe(false);
  });
});
