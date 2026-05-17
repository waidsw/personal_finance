import type { AccountWithKind } from '@shared/domain';

export interface Totals {
  totalAssets: number;
  totalLiabilities: number;
}

export function totalsByKind(accounts: AccountWithKind[]): Totals {
  let totalAssets = 0;
  let totalLiabilities = 0;
  for (const a of accounts) {
    if (a.archivedAt) continue;
    if (a.kind === 'asset') totalAssets += a.balance;
    else totalLiabilities += a.balance;
  }
  return { totalAssets, totalLiabilities };
}

export function netWorth(totalAssets: number, totalLiabilities: number): number {
  return totalAssets - totalLiabilities;
}

export function debtRatio(totalAssets: number, totalLiabilities: number): number | null {
  if (totalAssets === 0) return null;
  return totalLiabilities / totalAssets;
}
