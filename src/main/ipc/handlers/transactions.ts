import { z } from 'zod';
import { ipcMain } from 'electron';
import { Channels } from '@shared/ipc/channels';
import { CreateTransactionInput, UpdateTransactionInput } from '@shared/schemas';
import { wrap } from '@main/ipc/register';
import * as repo from '@main/repo/transactions';
import type { DB } from '@main/db/client';

const ListFilter = z.object({
  type: z.enum(['all', 'income', 'expense', 'investment_return', 'transfer']).optional(),
  from: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  to: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  accountId: z.string().min(1).optional(),
});

export function registerTransactionHandlers(db: DB): void {
  ipcMain.handle(
    Channels.TransactionList,
    wrap(ListFilter, async (input) => repo.listTransactions(db, input)),
  );
  ipcMain.handle(
    Channels.TransactionCreate,
    wrap(CreateTransactionInput, async (input) => repo.createTransaction(db, input)),
  );
  ipcMain.handle(
    Channels.TransactionUpdate,
    wrap(UpdateTransactionInput, async (input) => repo.updateTransaction(db, input)),
  );
  ipcMain.handle(
    Channels.TransactionDelete,
    wrap(z.object({ id: z.string().min(1) }), async (input) => {
      repo.deleteTransaction(db, input);
    }),
  );
  ipcMain.handle(
    Channels.TransactionMonthSummary,
    wrap(z.object({ monthKey: z.string().regex(/^\d{4}-\d{2}$/) }), async (input) =>
      repo.monthSummary(db, input),
    ),
  );
}
