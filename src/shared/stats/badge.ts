export type BadgeState =
  | { kind: 'achieved' }
  | { kind: 'no_goal' }
  | { kind: 'no_data' }
  | { kind: 'on_track'; gap: number }
  | { kind: 'slight_drift'; gap: number }
  | { kind: 'major_drift'; gap: number };

export function computeBadgeState(args: {
  currentNetWorth: number | null;
  goalTargetNetWorth: number | null;
  latestMonthGap: number | null;
  prevMonthGap: number | null;
}): BadgeState {
  if (args.goalTargetNetWorth === null) return { kind: 'no_goal' };
  if (args.currentNetWorth !== null && args.currentNetWorth >= args.goalTargetNetWorth) {
    return { kind: 'achieved' };
  }
  if (args.latestMonthGap === null) return { kind: 'no_data' };
  if (args.latestMonthGap >= 0) return { kind: 'on_track', gap: args.latestMonthGap };
  if (args.prevMonthGap === null || args.prevMonthGap >= 0) {
    return { kind: 'slight_drift', gap: args.latestMonthGap };
  }
  return { kind: 'major_drift', gap: args.latestMonthGap };
}
