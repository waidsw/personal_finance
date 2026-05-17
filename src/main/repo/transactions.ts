import { and, desc, eq, gte, lt, lte, or, type SQL } from 'drizzle-orm';
import { addMonths } from 'date-fns';
import { transactions } from '@main/db/schema';
import type { DB } from '@main/db/client';
import type { Transaction, TransactionType } from '@shared/domain';
import type { TransactionFilter, MonthSummary } from '@shared/ipc/contract';
import { newId } from '@shared/ids';
import { parseYmd, toYmd } from '@shared/dates';

function mapTxn(row: typeof transactions.$inferSelect): Transaction {
  return {
    id: row.id,
    type: row.type,
    amount: row.amount,
    date: row.date,
    sourceAccountId: row.sourceAccountId,
    targetAccountId: row.targetAccountId,
    note: row.note,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function listTransactions(db: DB, filter: TransactionFilter): Transaction[] {
  const conds: SQL[] = [];
  if (filter.type && filter.type !== 'all') conds.push(eq(transactions.type, filter.type));
  if (filter.from) conds.push(gte(transactions.date, filter.from));
  if (filter.to) conds.push(lte(transactions.date, filter.to));
  if (filter.accountId) {
    const accountCond = or(
      eq(transactions.sourceAccountId, filter.accountId),
      eq(transactions.targetAccountId, filter.accountId),
    );
    if (accountCond) conds.push(accountCond);
  }
  const rows = db
    .select()
    .from(transactions)
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(transactions.date), desc(transactions.createdAt))
    .all();
  return rows.map(mapTxn);
}

export function createTransaction(
  db: DB,
  input: {
    type: TransactionType;
    amount: number;
    date: string;
    sourceAccountId: string;
    targetAccountId: string | null;
    note: string | null;
  },
): Transaction {
  const now = new Date().toISOString();
  const id = newId();
  const row = {
    id,
    type: input.type,
    amount: input.amount,
    date: input.date,
    sourceAccountId: input.sourceAccountId,
    targetAccountId: input.targetAccountId,
    note: input.note,
    createdAt: now,
    updatedAt: now,
  };
  db.insert(transactions).values(row).run();
  return mapTxn(row);
}

export function updateTransaction(
  db: DB,
  input: {
    id: string;
    type: TransactionType;
    amount: number;
    date: string;
    sourceAccountId: string;
    targetAccountId: string | null;
    note: string | null;
  },
): Transaction {
  const existing = db.select().from(transactions).where(eq(transactions.id, input.id)).get();
  if (!existing) throw new Error('NOT_FOUND');
  const now = new Date().toISOString();
  db.update(transactions)
    .set({
      type: input.type,
      amount: input.amount,
      date: input.date,
      sourceAccountId: input.sourceAccountId,
      targetAccountId: input.targetAccountId,
      note: input.note,
      updatedAt: now,
    })
    .where(eq(transactions.id, input.id))
    .run();
  const row = db.select().from(transactions).where(eq(transactions.id, input.id)).get();
  if (!row) throw new Error('NOT_FOUND');
  return mapTxn(row);
}

export function deleteTransaction(db: DB, input: { id: string }): void {
  db.delete(transactions).where(eq(transactions.id, input.id)).run();
}

export function monthSummary(db: DB, input: { monthKey: string }): MonthSummary {
  // Half-open interval [from, cutoff) — plan B4 修订. Avoids the
  // `<= 'YYYY-MM-31'` string compare bug on Feb/Apr/Jun/Sep/Nov.
  const from = `${input.monthKey}-01`;
  const cutoff = toYmd(addMonths(parseYmd(from), 1));
  const rows = db
    .select()
    .from(transactions)
    .where(and(gte(transactions.date, from), lt(transactions.date, cutoff)))
    .all();
  let income = 0;
  let expense = 0;
  let invRet = 0;
  let income_count = 0;
  let expense_count = 0;
  let investmentReturn_count = 0;
  let transfer_count = 0;
  for (const r of rows) {
    if (r.type === 'income') {
      income += r.amount;
      income_count++;
    } else if (r.type === 'expense') {
      expense += r.amount;
      expense_count++;
    } else if (r.type === 'investment_return') {
      invRet += r.amount;
      investmentReturn_count++;
    } else if (r.type === 'transfer') {
      transfer_count++;
    }
  }
  return {
    income,
    expense,
    investmentReturn: invRet,
    netFlow: income - expense + invRet,
    income_count,
    expense_count,
    investmentReturn_count,
    transfer_count,
  };
}
