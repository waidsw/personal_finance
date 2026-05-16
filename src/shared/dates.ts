import {
  format,
  parse,
  startOfMonth,
  endOfMonth,
  subMonths,
  differenceInCalendarDays,
} from 'date-fns';

export function toYmd(d: Date): string {
  return format(d, 'yyyy-MM-dd');
}

export function parseYmd(s: string): Date {
  return parse(s, 'yyyy-MM-dd', new Date());
}

export function monthKey(d: Date): string {
  return format(d, 'yyyy-MM');
}

export function monthStart(d: Date): Date {
  return startOfMonth(d);
}

export function monthEnd(d: Date): Date {
  return endOfMonth(d);
}

/** 返回从给定日期回数 12 个月（含当月）的 YYYY-MM 数组，递增排序。 */
export function recentTwelveMonths(asOf: Date): string[] {
  const out: string[] = [];
  for (let i = 11; i >= 0; i--) {
    out.push(monthKey(subMonths(asOf, i)));
  }
  return out;
}

/** 返回 to - from 的自然日差（to 在 from 之后为正，之前为负）。 */
export function daysBetween(from: Date, to: Date): number {
  return differenceInCalendarDays(to, from);
}

export function isFutureDate(ymd: string, today: Date): boolean {
  return ymd > toYmd(today);
}
