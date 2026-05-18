import { z } from 'zod';
import { ipcMain } from 'electron';
import { Channels } from '@shared/ipc/channels';
import { CreateCategoryInput, UpdateCategoryInput } from '@shared/schemas';
import { wrap } from '@main/ipc/register';
import * as repo from '@main/repo/categories';
import type { DB } from '@main/db/client';

export function registerCategoryHandlers(db: DB): void {
  ipcMain.handle(
    Channels.CategoryList,
    wrap(z.void(), async () => repo.listCategories(db)),
  );
  ipcMain.handle(
    Channels.CategoryCreate,
    wrap(CreateCategoryInput, async (input) => repo.createCategory(db, input)),
  );
  ipcMain.handle(
    Channels.CategoryUpdate,
    wrap(UpdateCategoryInput, async (input) => repo.updateCategory(db, input)),
  );
  ipcMain.handle(
    Channels.CategoryDelete,
    wrap(z.object({ id: z.string().min(1) }), async (input) => {
      repo.deleteCategory(db, input);
    }),
  );
}
