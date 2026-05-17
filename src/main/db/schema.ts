import { sqliteTable, text, integer, index, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

export const categories = sqliteTable('categories', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  kind: text('kind', { enum: ['asset', 'liability'] }).notNull(),
  isPreset: integer('is_preset', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const accounts = sqliteTable(
  'accounts',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    categoryId: text('category_id')
      .notNull()
      .references(() => categories.id),
    balance: integer('balance').notNull().default(0),
    lastBalanceUpdateAt: text('last_balance_update_at'),
    note: text('note'),
    archivedAt: text('archived_at'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('idx_accounts_archived').on(t.archivedAt)],
);

export const transactions = sqliteTable(
  'transactions',
  {
    id: text('id').primaryKey(),
    type: text('type', {
      enum: ['income', 'expense', 'investment_return', 'transfer'],
    }).notNull(),
    amount: integer('amount').notNull(),
    date: text('date').notNull(),
    sourceAccountId: text('source_account_id')
      .notNull()
      .references(() => accounts.id),
    targetAccountId: text('target_account_id').references(() => accounts.id),
    note: text('note'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    index('idx_transactions_date').on(t.date),
    index('idx_transactions_source').on(t.sourceAccountId),
    index('idx_transactions_target').on(t.targetAccountId),
  ],
);

export const balanceSnapshots = sqliteTable(
  'balance_snapshots',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id')
      .notNull()
      .references(() => accounts.id),
    balance: integer('balance').notNull(),
    snapshotDate: text('snapshot_date').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('idx_snapshots_acct_date').on(t.accountId, t.snapshotDate)],
);

export const goals = sqliteTable(
  'goals',
  {
    id: text('id').primaryKey(),
    startNetWorth: integer('start_net_worth').notNull(),
    targetNetWorth: integer('target_net_worth').notNull(),
    startDate: text('start_date').notNull(),
    targetDate: text('target_date').notNull(),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(false),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    // Partial unique: at most one goal with isActive=true at any time.
    uniqueIndex('uniq_goal_active')
      .on(t.isActive)
      .where(sql`${t.isActive} = 1`),
  ],
);

export type DbCategory = typeof categories.$inferSelect;
export type DbAccount = typeof accounts.$inferSelect;
export type DbTransaction = typeof transactions.$inferSelect;
export type DbSnapshot = typeof balanceSnapshots.$inferSelect;
export type DbGoal = typeof goals.$inferSelect;
