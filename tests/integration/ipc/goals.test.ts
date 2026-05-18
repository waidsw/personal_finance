import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import { makeDb } from '../repo/_helpers';
import * as repo from '@main/repo/goals';
import { wrap } from '@main/ipc/register';
import { CreateGoalInput, UpdateGoalInput } from '@shared/schemas';

const fakeEvent = {} as Electron.IpcMainInvokeEvent;

describe('goal handlers', () => {
  it('getActive 无 goal → null', async () => {
    const db = makeDb();
    const get = wrap(z.void(), async () => repo.getActiveGoal(db));
    const res = await get(fakeEvent, undefined);
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.data).toBeNull();
  });

  it('create 合法输入', async () => {
    const db = makeDb();
    const create = wrap(CreateGoalInput, async (input) => repo.createGoal(db, input));
    const res = await create(fakeEvent, {
      startNetWorth: 0,
      targetNetWorth: 100000,
      startDate: '2025-01-01',
      targetDate: '2028-01-01',
    });
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.data.isActive).toBe(true);
  });

  it('create targetDate ≤ startDate → VALIDATION', async () => {
    const db = makeDb();
    const create = wrap(CreateGoalInput, async (input) => repo.createGoal(db, input));
    const res = await create(fakeEvent, {
      startNetWorth: 0,
      targetNetWorth: 100,
      startDate: '2025-01-01',
      targetDate: '2024-01-01',
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe('VALIDATION');
  });

  it('create targetNetWorth ≤ startNetWorth → VALIDATION', async () => {
    const db = makeDb();
    const create = wrap(CreateGoalInput, async (input) => repo.createGoal(db, input));
    const res = await create(fakeEvent, {
      startNetWorth: 100,
      targetNetWorth: 100,
      startDate: '2025-01-01',
      targetDate: '2028-01-01',
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe('VALIDATION');
  });

  it('update 不存在 id → NOT_FOUND', async () => {
    const db = makeDb();
    const update = wrap(UpdateGoalInput, async (input) => repo.updateGoal(db, input));
    const res = await update(fakeEvent, {
      id: 'nope',
      startNetWorth: 0,
      targetNetWorth: 100,
      startDate: '2025-01-01',
      targetDate: '2028-01-01',
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe('NOT_FOUND');
  });

  it('delete 空 id → VALIDATION', async () => {
    const db = makeDb();
    const del = wrap(z.object({ id: z.string().min(1) }), async (input) => {
      repo.deleteGoal(db, input);
    });
    const res = await del(fakeEvent, { id: '' });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe('VALIDATION');
  });
});
