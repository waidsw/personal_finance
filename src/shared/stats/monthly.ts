import { addMonths } from 'date-fns';
import { parseYmd, toYmd } from '@shared/dates';
import type { BalanceSnapshot } from '@shared/domain';

export interface MonthlyAccount {
  id: string;
  kind: 'asset' | 'liability';
  archivedAt: string | null;
}

export interface MonthlyPoint {
  monthKey: string;
  actual: number | null;
}

/** Exclusive upper bound for the half-open interval: returns the YYYY-MM-DD of
 *  the first day of the next month. Used with `<` (strict) comparison to avoid
 *  the `<= '${monthKey}-31'` bug on Feb/Apr/Jun/Sep/Nov string comparisons. */
function nextMonthStart(monthKey: string): string {
  return toYmd(addMonths(parseYmd(`${monthKey}-01`), 1));
}

export function monthlyNetWorth(args: {
  months: string[];
  accounts: MonthlyAccount[];
  snapshots: BalanceSnapshot[];
}): MonthlyPoint[] {
  const active = args.accounts.filter((a) => !a.archivedAt);
  if (active.length === 0) {
    return args.months.map((m) => ({ monthKey: m, actual: null }));
  }
  const byAccount = new Map<string, BalanceSnapshot[]>();
  for (const s of args.snapshots) {
    const arr = byAccount.get(s.accountId) ?? [];
    arr.push(s);
    byAccount.set(s.accountId, arr);
  }
  for (const arr of byAccount.values()) {
    arr.sort((a, b) => a.snapshotDate.localeCompare(b.snapshotDate));
  }

  const out: MonthlyPoint[] = [];
  for (const monthKey of args.months) {
    const cutoff = nextMonthStart(monthKey);
    let totalAssets = 0;
    let totalLiabilities = 0;
    let anyAccountHasSnapshot = false;
    for (const acc of active) {
      const arr = byAccount.get(acc.id) ?? [];
      // Ascending sort + strict `<` half-open upper bound: do not change to
      // `<=` or `findLast` — both would break the half-open interval semantics.
      let pick: BalanceSnapshot | null = null;
      for (const s of arr) {
        if (s.snapshotDate < cutoff) {
          pick = s;
        } else {
          break;
        }
      }
      if (!pick) continue;
      anyAccountHasSnapshot = true;
      if (acc.kind === 'asset') totalAssets += pick.balance;
      else totalLiabilities += pick.balance;
    }
    out.push({ monthKey, actual: anyAccountHasSnapshot ? totalAssets - totalLiabilities : null });
  }
  return out;
}
