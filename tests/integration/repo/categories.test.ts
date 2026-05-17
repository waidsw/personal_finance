import { describe, it, expect } from 'vitest';
import { makeDb, seedPresets } from './_helpers';
import {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} from '@main/repo/categories';
import { createAccount } from '@main/repo/accounts';

describe('categories repo', () => {
  it('listCategories 返回 5 个预置 + 自定义', () => {
    const db = makeDb();
    seedPresets(db);
    const list1 = listCategories(db);
    expect(list1).toHaveLength(5);
    createCategory(db, { name: '加密', kind: 'asset' });
    const list2 = listCategories(db);
    expect(list2).toHaveLength(6);
  });

  it('createCategory 默认 isPreset=false', () => {
    const db = makeDb();
    const c = createCategory(db, { name: '加密', kind: 'asset' });
    expect(c.isPreset).toBe(false);
  });

  it('updateCategory 可改 name 和 kind（自定义 category）', () => {
    const db = makeDb();
    const c = createCategory(db, { name: '加密', kind: 'asset' });
    const upd = updateCategory(db, { id: c.id, name: 'BTC', kind: 'asset' });
    expect(upd.name).toBe('BTC');
  });

  it('updateCategory 阻止 preset 改名（v4 段 Task 3.3 follow-up）', () => {
    const db = makeDb();
    seedPresets(db);
    const cash = listCategories(db).find((c) => c.name === '现金');
    expect(cash).toBeDefined();
    expect(() => updateCategory(db, { id: cash!.id, name: '钱包' })).toThrow('CONFLICT');
  });

  it('updateCategory 阻止 preset 改 kind', () => {
    const db = makeDb();
    seedPresets(db);
    const cash = listCategories(db).find((c) => c.name === '现金');
    expect(() => updateCategory(db, { id: cash!.id, kind: 'liability' })).toThrow('CONFLICT');
  });

  it('deleteCategory 无关联账户成功', () => {
    const db = makeDb();
    const c = createCategory(db, { name: '加密', kind: 'asset' });
    deleteCategory(db, { id: c.id });
    expect(listCategories(db)).toHaveLength(0);
  });

  it('deleteCategory 有关联账户报 CONFLICT', () => {
    const db = makeDb();
    const c = createCategory(db, { name: '加密', kind: 'asset' });
    createAccount(db, {
      name: '钱包',
      categoryId: c.id,
      initialBalance: 0,
      balanceDate: '2026-05-01',
      note: null,
    });
    expect(() => deleteCategory(db, { id: c.id })).toThrow('CONFLICT');
  });
});
