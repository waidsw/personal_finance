import { z } from 'zod';
import { ipcMain } from 'electron';
import { Channels } from '@shared/ipc/channels';
import { CreateGoalInput, UpdateGoalInput } from '@shared/schemas';
import { wrap } from '@main/ipc/register';
import * as repo from '@main/repo/goals';
import type { DB } from '@main/db/client';

export function registerGoalHandlers(db: DB): void {
  ipcMain.handle(
    Channels.GoalGetActive,
    wrap(z.void(), async () => repo.getActiveGoal(db)),
  );
  ipcMain.handle(
    Channels.GoalCreate,
    wrap(CreateGoalInput, async (input) => repo.createGoal(db, input)),
  );
  ipcMain.handle(
    Channels.GoalUpdate,
    wrap(UpdateGoalInput, async (input) => repo.updateGoal(db, input)),
  );
  ipcMain.handle(
    Channels.GoalDelete,
    wrap(z.object({ id: z.string().min(1) }), async (input) => {
      repo.deleteGoal(db, input);
    }),
  );
}
