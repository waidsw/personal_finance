import { z } from 'zod';
import { ipcMain } from 'electron';
import { Channels } from '@shared/ipc/channels';
import { wrap } from '@main/ipc/register';
import * as repo from '@main/repo/stats';
import type { DB } from '@main/db/client';

const MonthKey = z.object({ monthKey: z.string().regex(/^\d{4}-\d{2}$/) });

export function registerStatsHandlers(db: DB): void {
  ipcMain.handle(
    Channels.StatsDashboard,
    wrap(MonthKey, async (input) => repo.getDashboardStats(db, input)),
  );
  ipcMain.handle(
    Channels.StatsGoalDetail,
    wrap(MonthKey, async (input) => repo.getGoalDetail(db, input)),
  );
}
