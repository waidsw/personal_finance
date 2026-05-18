import { z } from 'zod';
import { ipcMain } from 'electron';
import { Channels } from '@shared/ipc/channels';
import { CreateAccountInput, UpdateAccountInput, UpdateBalanceInput } from '@shared/schemas';
import { wrap } from '@main/ipc/register';
import * as repo from '@main/repo/accounts';
import * as snaps from '@main/repo/snapshots';
import type { DB } from '@main/db/client';

export function registerAccountHandlers(db: DB): void {
  ipcMain.handle(
    Channels.AccountList,
    wrap(z.object({ includeArchived: z.boolean() }), async (input) => repo.listAccounts(db, input)),
  );
  ipcMain.handle(
    Channels.AccountCreate,
    wrap(CreateAccountInput, async (input) => repo.createAccount(db, input)),
  );
  ipcMain.handle(
    Channels.AccountUpdate,
    wrap(UpdateAccountInput, async (input) => repo.updateAccount(db, input)),
  );
  ipcMain.handle(
    Channels.AccountArchive,
    wrap(z.object({ id: z.string().min(1) }), async (input) => {
      repo.archiveAccount(db, input);
    }),
  );
  ipcMain.handle(
    Channels.AccountDelete,
    wrap(z.object({ id: z.string().min(1) }), async (input) => {
      repo.deleteAccount(db, input);
    }),
  );
  ipcMain.handle(
    Channels.AccountUpdateBalance,
    wrap(UpdateBalanceInput, async (input) => snaps.recordBalance(db, input)),
  );
  ipcMain.handle(
    Channels.AccountSnapshots,
    wrap(
      z.object({ accountId: z.string().min(1), limit: z.number().int().positive().max(50) }),
      async (input) => snaps.snapshotsForAccount(db, input),
    ),
  );
}
