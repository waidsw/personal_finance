export const Channels = {
  // categories
  CategoryList: 'category.list',
  CategoryCreate: 'category.create',
  CategoryUpdate: 'category.update',
  CategoryDelete: 'category.delete',
  // accounts
  AccountList: 'account.list',
  AccountCreate: 'account.create',
  AccountUpdate: 'account.update',
  AccountArchive: 'account.archive',
  AccountDelete: 'account.delete',
  AccountUpdateBalance: 'account.updateBalance',
  AccountSnapshots: 'account.snapshots',
  // transactions
  TransactionList: 'transaction.list',
  TransactionCreate: 'transaction.create',
  TransactionUpdate: 'transaction.update',
  TransactionDelete: 'transaction.delete',
  TransactionMonthSummary: 'transaction.monthSummary',
  // goals
  GoalGetActive: 'goal.getActive',
  GoalCreate: 'goal.create',
  GoalUpdate: 'goal.update',
  GoalDelete: 'goal.delete',
  // stats
  StatsDashboard: 'stats.dashboard',
  StatsGoalDetail: 'stats.goalDetail',
  // csv
  CsvExport: 'csv.export',
} as const;

export type ChannelName = (typeof Channels)[keyof typeof Channels];
