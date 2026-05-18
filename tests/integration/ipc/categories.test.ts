import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import { makeDb, seedPresets } from '../repo/_helpers';
import * as repo from '@main/repo/categories';
import { wrap } from '@main/ipc/register';
import { CreateCategoryInput, UpdateCategoryInput } from '@shared/schemas';

const fakeEvent = {} as Electron.IpcMainInvokeEvent;

describe('category handlers', () => {
  it('list 返回 5 个预置 category', async () => {
    const db = makeDb();
    seedPresets(db);
    const list = wrap(z.void(), async () => repo.listCategories(db));
    const res = await list(fakeEvent, undefined);
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.data.length).toBe(5);
  });

  it('create 合法输入', async () => {
    const db = makeDb();
    const create = wrap(CreateCategoryInput, async (input) => repo.createCategory(db, input));
    const res = await create(fakeEvent, { name: '加密', kind: 'asset' });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.name).toBe('加密');
      expect(res.data.isPreset).toBe(false);
    }
  });

  it('create 非法 kind 报 VALIDATION', async () => {
    const db = makeDb();
    const create = wrap(CreateCategoryInput, async (input) => repo.createCategory(db, input));
    const res = await create(fakeEvent, { name: '加密', kind: 'unknown' });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe('VALIDATION');
  });

  it('update preset → CONFLICT', async () => {
    const db = makeDb();
    seedPresets(db);
    const cash = repo.listCategories(db).find((c) => c.name === '现金')!;
    const update = wrap(UpdateCategoryInput, async (input) => repo.updateCategory(db, input));
    const res = await update(fakeEvent, { id: cash.id, name: '钱包' });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe('CONFLICT');
  });

  it('delete 不存在的 id 静默成功（idempotent）', async () => {
    const db = makeDb();
    const del = wrap(z.object({ id: z.string().min(1) }), async (input) => {
      repo.deleteCategory(db, input);
    });
    const res = await del(fakeEvent, { id: 'nope' });
    expect(res.ok).toBe(true);
  });

  it('delete 空 id → VALIDATION', async () => {
    const db = makeDb();
    const del = wrap(z.object({ id: z.string().min(1) }), async (input) => {
      repo.deleteCategory(db, input);
    });
    const res = await del(fakeEvent, { id: '' });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe('VALIDATION');
  });
});
