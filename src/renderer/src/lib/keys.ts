export const qk = {
  categories: ['categories'] as const,
  accounts: (includeArchived: boolean) => ['accounts', includeArchived] as const,
  snapshots: (accountId: string) => ['snapshots', accountId] as const,
  transactions: (filter: object) => ['transactions', filter] as const,
  monthSummary: (monthKey: string) => ['transaction-month-summary', monthKey] as const,
  goal: () => ['goal', 'active'] as const,
  dashboardStats: (monthKey: string) => ['stats', 'dashboard', monthKey] as const,
  goalDetail: (monthKey: string) => ['stats', 'goal', monthKey] as const,
};
