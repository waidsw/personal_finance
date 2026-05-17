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

/** 半开区间上界：返回下个月 1 号的 YYYY-MM-DD，作为 `< cutoff` 的排他上界。
 *  避免 `<= '${monthKey}-31'` 对 2/4/6/9/11 月的字符串比较误判。 */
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
