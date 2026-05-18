import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import { makeDb, seedPresets } from '../repo/_helpers';
import * as repo from '@main/repo/stats';
import { wrap } from '@main/ipc/register';

const fakeEvent = {} as Electron.IpcMainInvokeEvent;
const MonthKey = z.object({ monthKey: z.string().regex(/^\d{4}-\d{2}$/) });

describe('stats handlers', () => {
  it('dashboard 合法 monthKey → ok', async () => {
    const db = makeDb();
    seedPresets(db);
    const dashboard = wrap(MonthKey, async (input) => repo.getDashboardStats(db, input));
    const res = await dashboard(fakeEvent, { monthKey: '2026-05' });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.badge.kind).toBe('no_goal');
      expect(res.data.totalAssets).toBe(0);
    }
  });

  it('dashboard 非法 monthKey → VALIDATION', async () => {
    const db = makeDb();
    const dashboard = wrap(MonthKey, async (input) => repo.getDashboardStats(db, input));
    const res = await dashboard(fakeEvent, { monthKey: '2026-5' });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe('VALIDATION');
  });

  it('goalDetail 合法 monthKey → ok', async () => {
    const db = makeDb();
    seedPresets(db);
    const detail = wrap(MonthKey, async (input) => repo.getGoalDetail(db, input));
    const res = await detail(fakeEvent, { monthKey: '2026-05' });
    expect(res.ok).toBe(true);
    if (res.ok) {
      // No goal → milestones with empty dates
      expect(res.data.goal).toBeNull();
      expect(res.data.milestones.halfReached).toBe(false);
    }
  });

  it('goalDetail 缺少 monthKey → VALIDATION', async () => {
    const db = makeDb();
    const detail = wrap(MonthKey, async (input) => repo.getGoalDetail(db, input));
    const res = await detail(fakeEvent, {});
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe('VALIDATION');
  });
});
