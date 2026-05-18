import { z } from 'zod';
import { ipcMain, dialog, BrowserWindow } from 'electron';
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { Channels } from '@shared/ipc/channels';
import { wrap } from '@main/ipc/register';
import { ErrCodes } from '@shared/ipc/result';
import { exportToCsv } from '@main/repo/csv';
import type { DB } from '@main/db/client';

const CsvInput = z.object({
  tables: z.array(z.enum(['accounts', 'categories', 'transactions', 'snapshots', 'goals'])).min(1),
});

export function registerCsvHandlers(db: DB): void {
  ipcMain.handle(
    Channels.CsvExport,
    wrap(CsvInput, async (input, event) => {
      // M3: prefer the window owning the invoking webContents — focused window
      // can be null when user switched away via dock.
      const win = BrowserWindow.fromWebContents(event.sender);
      const result = win
        ? await dialog.showOpenDialog(win, {
            properties: ['openDirectory', 'createDirectory'],
            title: '选择 CSV 导出目录',
          })
        : await dialog.showOpenDialog({
            properties: ['openDirectory', 'createDirectory'],
            title: '选择 CSV 导出目录',
          });
      if (result.canceled || !result.filePaths[0]) {
        throw new Error(ErrCodes.UserCanceled);
      }
      const stamp = new Date().toISOString().slice(0, 10);
      const dir = path.join(result.filePaths[0], `personal-finance-export-${stamp}`);
      mkdirSync(dir, { recursive: true });
      return exportToCsv(db, { outputDir: dir, tables: input.tables });
    }),
  );
}
