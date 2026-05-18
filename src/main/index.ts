import { app, BrowserWindow, shell } from 'electron';
import { join } from 'node:path';
import { electronApp, optimizer, is } from '@electron-toolkit/utils';
import type Database from 'better-sqlite3';
import { initLogging } from './logging';
import { createDb } from './db/client';
import { runMigrations } from './db/migrate';
import { ensurePresetCategories } from './db/seed';
import { dbPath } from './paths';
import { registerCategoryHandlers } from './ipc/handlers/categories';
import { registerAccountHandlers } from './ipc/handlers/accounts';
import { registerTransactionHandlers } from './ipc/handlers/transactions';
import { registerGoalHandlers } from './ipc/handlers/goals';
import { registerStatsHandlers } from './ipc/handlers/stats';
import { registerCsvHandlers } from './ipc/handlers/csv';

const log = initLogging();

let sqliteRef: Database.Database | null = null;

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 700,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
    },
  });
  win.on('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(process.env['ELECTRON_RENDERER_URL']);
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'));
  }
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.personalfinance');
  app.on('browser-window-created', (_, w) => optimizer.watchWindowShortcuts(w));

  try {
    const { db, sqlite } = createDb(dbPath());
    sqliteRef = sqlite;
    runMigrations(db);
    ensurePresetCategories(db);

    registerCategoryHandlers(db);
    registerAccountHandlers(db);
    registerTransactionHandlers(db);
    registerGoalHandlers(db);
    registerStatsHandlers(db);
    registerCsvHandlers(db);

    log.info('App bootstrap success, DB at', dbPath());
  } catch (e) {
    log.error('Bootstrap failed', e);
    app.exit(1);
    return;
  }

  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// Close sqlite cleanly on quit to flush the WAL and prevent dirty shutdown.
app.on('before-quit', () => {
  if (sqliteRef) {
    try {
      sqliteRef.close();
    } catch (e) {
      log.warn('sqlite.close failed', e);
    }
    sqliteRef = null;
  }
});
