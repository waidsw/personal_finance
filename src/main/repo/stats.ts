import type { DB } from '@main/db/client';
import { listAccounts } from './accounts';
import { allSnapshots } from './snapshots';
import { getActiveGoal } from './goals';
import { totalsByKind, netWorth as calcNet, debtRatio } from '@shared/stats/netWorth';
import { monthlyNetWorth } from '@shared/stats/monthly';
import { computeBadgeState } from '@shared/stats/badge';
import { structureByCategory } from '@shared/stats/structure';
import {
  goalProgress,
  expectedNetWorth,
  goalGap,
  averageMonthlyGrowth,
  requiredMonthlyGrowth,
  predictEta,
} from '@shared/stats/goal';
import { recentTwelveMonths, parseYmd, toYmd, monthEnd, daysBetween } from '@shared/dates';
import type { DashboardStats, GoalDetail } from '@shared/ipc/contract';

/** Given 'YYYY-MM' return last day of that month as 'YYYY-MM-DD' (M5: use shared monthEnd). */
function monthEndYmd(monthKey: string): string {
  return toYmd(monthEnd(parseYmd(`${monthKey}-01`)));
}

function midDate(a: string, b: string): string {
  const mid = (parseYmd(a).getTime() + parseYmd(b).getTime()) / 2;
  return toYmd(new Date(mid));
}

export function getDashboardStats(db: DB, input: { monthKey: string }): DashboardStats {
  const accounts = listAccounts(db, { includeArchived: true });
  // G3: archived accounts excluded from all stat aggregations.
  const active = accounts.filter((a) => !a.archivedAt);
  const totals = totalsByKind(active);
  const currentNetWorth = calcNet(totals.totalAssets, totals.totalLiabilities);

  const months = recentTwelveMonths(parseYmd(monthEndYmd(input.monthKey)));
  const snapshots = allSnapshots(db);
  const monthly = monthlyNetWorth({
    months,
    accounts: active.map((a) => ({ id: a.id, kind: a.kind, archivedAt: a.archivedAt })),
    snapshots,
  });

  const goal = getActiveGoal(db);
  const expected: Array<{ monthKey: string; expected: number | null }> = months.map((m) => {
    if (!goal) return { monthKey: m, expected: null };
    return {
      monthKey: m,
      expected: expectedNetWorth({
        startNetWorth: goal.startNetWorth,
        targetNetWorth: goal.targetNetWorth,
        startDate: goal.startDate,
        targetDate: goal.targetDate,
        asOf: monthEndYmd(m),
      }),
    };
  });

  // B3: latestMonthGap uses real-time netWorth vs current month's expected,
  // keeping the gap dimension consistent with the displayed currentNetWorth.
  const lastExpected = expected[expected.length - 1];
  const todayMonthExpected = lastExpected?.expected ?? null;
  const latestGap =
    goal && todayMonthExpected !== null ? currentNetWorth - todayMonthExpected : null;

  // M4: prevMonthGap walks back to the most recent earlier month that has BOTH
  // an actual snapshot AND an expected value — distinguishes "data gap mid-history"
  // from "no history yet".
  let prevGap: number | null = null;
  if (goal) {
    for (let i = monthly.length - 2; i >= 0; i--) {
      const mPoint = monthly[i];
      const ePoint = expected[i];
      if (mPoint && ePoint && mPoint.actual !== null && ePoint.expected !== null) {
        prevGap = mPoint.actual - ePoint.expected;
        break;
      }
    }
  }

  const badge = computeBadgeState({
    currentNetWorth,
    goalTargetNetWorth: goal?.targetNetWorth ?? null,
    latestMonthGap: latestGap,
    prevMonthGap: prevGap,
  });

  const structure = structureByCategory(active);

  const goalSummary = goal
    ? (() => {
        const asOf = toYmd(new Date());
        const p = goalProgress({
          startNetWorth: goal.startNetWorth,
          targetNetWorth: goal.targetNetWorth,
          startDate: goal.startDate,
          targetDate: goal.targetDate,
          asOf,
        });
        const exp = expectedNetWorth({
          startNetWorth: goal.startNetWorth,
          targetNetWorth: goal.targetNetWorth,
          startDate: goal.startDate,
          targetDate: goal.targetDate,
          asOf,
        });
        const trend = monthly.map((m) => ({ monthKey: m.monthKey, actual: m.actual }));
        const avg = averageMonthlyGrowth(trend, 3);
        const eta = predictEta({
          currentNetWorth,
          targetNetWorth: goal.targetNetWorth,
          averageMonthlyGrowth: avg,
          asOf,
        });
        return {
          progress: p,
          expectedNetWorth: exp,
          gap: goalGap(currentNetWorth, exp),
          etaDate: eta,
          achieved: currentNetWorth >= goal.targetNetWorth,
        };
      })()
    : null;

  return {
    totalAssets: totals.totalAssets,
    totalLiabilities: totals.totalLiabilities,
    netWorth: currentNetWorth,
    debtRatio: debtRatio(totals.totalAssets, totals.totalLiabilities),
    monthlyNetWorth: monthly,
    monthlyExpected: expected,
    badge,
    structure,
    goalSummary,
  };
}

export function getGoalDetail(db: DB, input: { monthKey: string }): GoalDetail {
  const base = getDashboardStats(db, input);
  const goal = getActiveGoal(db);
  const asOf = toYmd(new Date());
  const trend = base.monthlyNetWorth.map((m, i) => {
    const exp = base.monthlyExpected[i];
    return {
      monthKey: m.monthKey,
      actual: m.actual,
      expected: exp ? exp.expected : null,
    };
  });
  const avg = averageMonthlyGrowth(trend, 3);
  const reqGrowth = goal
    ? requiredMonthlyGrowth({
        targetNetWorth: goal.targetNetWorth,
        currentNetWorth: base.netWorth,
        targetDate: goal.targetDate,
        asOf,
      })
    : 0;
  const remaining = goal ? daysBetween(parseYmd(asOf), parseYmd(goal.targetDate)) : 0;
  // G4: halfReached uses inclusive `>=` (current === midpoint counts as reached).
  const halfNetWorth = goal ? Math.round((goal.startNetWorth + goal.targetNetWorth) / 2) : 0;
  const milestones = goal
    ? {
        start: { date: goal.startDate, netWorth: goal.startNetWorth },
        current: { date: asOf, netWorth: base.netWorth },
        half: { date: midDate(goal.startDate, goal.targetDate), netWorth: halfNetWorth },
        target: { date: goal.targetDate, netWorth: goal.targetNetWorth },
        halfReached: base.netWorth >= halfNetWorth,
      }
    : {
        start: { date: '', netWorth: 0 },
        current: { date: asOf, netWorth: base.netWorth },
        half: { date: '', netWorth: 0 },
        target: { date: '', netWorth: 0 },
        halfReached: false,
      };
  return {
    ...base,
    goal,
    trend,
    averageMonthlyGrowth: avg,
    requiredMonthlyGrowth: reqGrowth,
    remainingDays: remaining,
    milestones,
  };
}
