export type AccountKind = 'asset' | 'liability';

export type TransactionType = 'income' | 'expense' | 'investment_return' | 'transfer';

export interface Category {
  id: string;
  name: string;
  kind: AccountKind;
  isPreset: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Account {
  id: string;
  name: string;
  categoryId: string;
  /** 单位：分（cents） */
  balance: number;
  lastBalanceUpdateAt: string | null;
  note: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** 带类别 kind 的账户读模型，main 层 join 后向 renderer 返回。 */
export interface AccountWithKind extends Account {
  categoryName: string;
  kind: AccountKind;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  /** 单位：分；始终 > 0 */
  amount: number;
  /** ISO YYYY-MM-DD */
  date: string;
  sourceAccountId: string;
  targetAccountId: string | null;
  note: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BalanceSnapshot {
  id: string;
  accountId: string;
  /** 单位：分 */
  balance: number;
  snapshotDate: string;
  createdAt: string;
}

export interface Goal {
  id: string;
  /** 单位：分 */
  startNetWorth: number;
  /** 单位：分 */
  targetNetWorth: number;
  startDate: string;
  targetDate: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}
