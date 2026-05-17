import type { AccountWithKind, BalanceSnapshot, Category, Goal, Transaction } from '@shared/domain';
import type {
  CreateAccountInput,
  CreateCategoryInput,
  CreateGoalInput,
  CreateTransactionInput,
  UpdateAccountInput,
  UpdateBalanceInput,
  UpdateCategoryInput,
  UpdateGoalInput,
  UpdateTransactionInput,
} from '@shared/schemas';
import type { Channels } from './channels';

export interface DashboardStats {
  totalAssets: number;
  totalLiabilities: number;
  netWorth: number;
  debtRatio: number | null;
  monthlyNetWorth: Array<{ monthKey: string; actual: number | null }>;
  monthlyExpected: Array<{ monthKey: string; expected: number | null }>;
  badge:
    | { kind: 'achieved' }
    | { kind: 'no_goal' }
    | { kind: 'no_data' }
    | { kind: 'on_track'; gap: number }
    | { kind: 'slight_drift'; gap: number }
    | { kind: 'major_drift'; gap: number };
  structure: {
    assets: Array<{ categoryId: string; categoryName: string; total: number }>;
    liabilities: Array<{ categoryId: string; categoryName: string; total: number }>;
  };
  goalSummary: null | {
    progress: number;
    expectedNetWorth: number;
    gap: number;
    etaDate: string | null;
    achieved: boolean;
  };
}

export interface GoalDetail extends DashboardStats {
  goal: Goal | null;
  trend: Array<{ monthKey: string; actual: number | null; expected: number | null }>;
  averageMonthlyGrowth: number | null;
  requiredMonthlyGrowth: number;
  remainingDays: number;
  milestones: {
    start: { date: string; netWorth: number };
    current: { date: string; netWorth: number | null };
    half: { date: string; netWorth: number };
    target: { date: string; netWorth: number };
    halfReached: boolean;
  };
}

export interface TransactionFilter {
  type?: 'all' | 'income' | 'expense' | 'investment_return' | 'transfer';
  from?: string;
  to?: string;
  accountId?: string;
}

export interface MonthSummary {
  income: number;
  expense: number;
  investmentReturn: number;
  netFlow: number;
  income_count: number;
  expense_count: number;
  investmentReturn_count: number;
  transfer_count: number;
}

export interface CsvExportInput {
  tables: Array<'accounts' | 'categories' | 'transactions' | 'snapshots' | 'goals'>;
  /** main 用 dialog.showOpenDialog 让用户选；renderer 不传 */
  outputDir?: string;
}

export interface CsvExportResult {
  outputDir: string;
  files: Array<{ table: string; path: string; rowCount: number }>;
}

/** 唯一权威：channel → 入参 / 出参 类型映射。 */
export interface IpcMap {
  [Channels.CategoryList]: { in: void; out: Category[] };
  [Channels.CategoryCreate]: { in: CreateCategoryInput; out: Category };
  [Channels.CategoryUpdate]: { in: UpdateCategoryInput; out: Category };
  [Channels.CategoryDelete]: { in: { id: string }; out: void };

  [Channels.AccountList]: { in: { includeArchived: boolean }; out: AccountWithKind[] };
  [Channels.AccountCreate]: { in: CreateAccountInput; out: AccountWithKind };
  [Channels.AccountUpdate]: { in: UpdateAccountInput; out: AccountWithKind };
  [Channels.AccountArchive]: { in: { id: string }; out: void };
  [Channels.AccountDelete]: { in: { id: string }; out: void };
  [Channels.AccountUpdateBalance]: { in: UpdateBalanceInput; out: BalanceSnapshot };
  [Channels.AccountSnapshots]: { in: { accountId: string; limit: number }; out: BalanceSnapshot[] };

  [Channels.TransactionList]: { in: TransactionFilter; out: Transaction[] };
  [Channels.TransactionCreate]: { in: CreateTransactionInput; out: Transaction };
  [Channels.TransactionUpdate]: { in: UpdateTransactionInput; out: Transaction };
  [Channels.TransactionDelete]: { in: { id: string }; out: void };
  [Channels.TransactionMonthSummary]: { in: { monthKey: string }; out: MonthSummary };

  [Channels.GoalGetActive]: { in: void; out: Goal | null };
  [Channels.GoalCreate]: { in: CreateGoalInput; out: Goal };
  [Channels.GoalUpdate]: { in: UpdateGoalInput; out: Goal };
  [Channels.GoalDelete]: { in: { id: string }; out: void };

  [Channels.StatsDashboard]: { in: { monthKey: string }; out: DashboardStats };
  [Channels.StatsGoalDetail]: { in: { monthKey: string }; out: GoalDetail };

  [Channels.CsvExport]: { in: CsvExportInput; out: CsvExportResult };
}

export type IpcInput<C extends keyof IpcMap> = IpcMap[C]['in'];
export type IpcOutput<C extends keyof IpcMap> = IpcMap[C]['out'];
