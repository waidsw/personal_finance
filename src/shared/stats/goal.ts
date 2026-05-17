import { addMonths, differenceInCalendarMonths } from 'date-fns';
import { parseYmd, toYmd } from '@shared/dates';

export interface GoalCurveInput {
  startNetWorth: number;
  targetNetWorth: number;
  startDate: string;
  targetDate: string;
  asOf: string;
}

export function goalProgress(input: GoalCurveInput): number {
  const start = parseYmd(input.startDate).getTime();
  const end = parseYmd(input.targetDate).getTime();
  const as = parseYmd(input.asOf).getTime();
  if (end <= start) return 1;
  if (as <= start) return 0;
  if (as >= end) return 1;
  return (as - start) / (end - start);
}

export function expectedNetWorth(input: GoalCurveInput): number {
  const p = goalProgress(input);
  return Math.round(input.startNetWorth + (input.targetNetWorth - input.startNetWorth) * p);
}

export function goalGap(currentNetWorth: number, expected: number): number {
  return currentNetWorth - expected;
}

export interface TrendPoint {
  monthKey: string;
  actual: number | null;
}

export function averageMonthlyGrowth(trend: TrendPoint[], preferredN: number): number | null {
  if (trend.length < 2) return null;

  const validIdxs: number[] = [];
  for (let i = 0; i < trend.length; i++) {
    const point = trend[i];
    if (point && point.actual !== null) validIdxs.push(i);
  }
  if (validIdxs.length < 2) return null;

  const latestIdx = validIdxs[validIdxs.length - 1];
  if (latestIdx === undefined) return null;

  // Walk back preferredN months from latest; if we land on a null/out-of-range,
  // fall back to the earliest valid index (largest usable window).
  let baselineIdx = latestIdx - preferredN;
  while (baselineIdx >= 0) {
    const point = trend[baselineIdx];
    if (point && point.actual !== null) break;
    baselineIdx--;
  }
  if (baselineIdx < 0) {
    const earliest = validIdxs[0];
    if (earliest === undefined) return null;
    baselineIdx = earliest;
    if (baselineIdx >= latestIdx) return null;
  }

  const months = latestIdx - baselineIdx;
  if (months <= 0) return null;

  const latestPoint = trend[latestIdx];
  const baselinePoint = trend[baselineIdx];
  if (!latestPoint || !baselinePoint) return null;
  const latest = latestPoint.actual;
  const baseline = baselinePoint.actual;
  if (latest === null || baseline === null) return null;

  return (latest - baseline) / months;
}

export function requiredMonthlyGrowth(args: {
  targetNetWorth: number;
  currentNetWorth: number;
  targetDate: string;
  asOf: string;
}): number {
  const months = differenceInCalendarMonths(parseYmd(args.targetDate), parseYmd(args.asOf));
  const remaining = args.targetNetWorth - args.currentNetWorth;
  if (months <= 0) return remaining;
  return remaining / months;
}

/** M10 fix: when target already reached, return null so the UI's achieved state
 *  owns the display (avoid the awkward "ETA: today" output). */
export function predictEta(args: {
  currentNetWorth: number;
  targetNetWorth: number;
  averageMonthlyGrowth: number | null;
  asOf: string;
}): string | null {
  if (args.currentNetWorth >= args.targetNetWorth) return null;
  if (args.averageMonthlyGrowth === null || args.averageMonthlyGrowth <= 0) return null;
  const monthsNeeded = Math.ceil(
    (args.targetNetWorth - args.currentNetWorth) / args.averageMonthlyGrowth,
  );
  return toYmd(addMonths(parseYmd(args.asOf), monthsNeeded));
}
