import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import { wrap } from '@main/ipc/register';

describe('ipc wrap', () => {
  it('成功路径返回 { ok: true, data }', async () => {
    const handler = wrap(z.object({ x: z.number() }), async (input) => input.x * 2);
    const res = await handler({} as Electron.IpcMainInvokeEvent, { x: 5 });
    expect(res).toEqual({ ok: true, data: 10 });
  });

  it('schema 失败 → { ok: false, error.code: VALIDATION, details: ZodIssue[] }', async () => {
    const handler = wrap(z.object({ x: z.number() }), async (input) => input.x);
    const res = await handler({} as Electron.IpcMainInvokeEvent, { x: 'oops' });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe('VALIDATION');
      // v4 段 follow-up: details should carry zod issues for field-level UI errors.
      expect(Array.isArray(res.error.details)).toBe(true);
      expect((res.error.details as Array<{ path: PropertyKey[] }>)[0]?.path).toEqual(['x']);
    }
  });

  it('handler throw Error("NOT_FOUND") → code NOT_FOUND', async () => {
    const handler = wrap(z.object({}), async () => {
      throw new Error('NOT_FOUND');
    });
    const res = await handler({} as Electron.IpcMainInvokeEvent, {});
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe('NOT_FOUND');
  });

  it('handler throw Error("CONFLICT") → code CONFLICT', async () => {
    const handler = wrap(z.object({}), async () => {
      throw new Error('CONFLICT');
    });
    const res = await handler({} as Electron.IpcMainInvokeEvent, {});
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe('CONFLICT');
  });

  it('handler throw Error("USER_CANCELED") → code USER_CANCELED', async () => {
    const handler = wrap(z.object({}), async () => {
      throw new Error('USER_CANCELED');
    });
    const res = await handler({} as Electron.IpcMainInvokeEvent, {});
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe('USER_CANCELED');
  });

  it('handler throw 未知 → code UNKNOWN，message 保留', async () => {
    const handler = wrap(z.object({}), async () => {
      throw new Error('boom unexpected');
    });
    const res = await handler({} as Electron.IpcMainInvokeEvent, {});
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe('UNKNOWN');
      expect(res.error.message).toBe('boom unexpected');
    }
  });

  it('handler throw 非 Error → code UNKNOWN，message 是 String(err)', async () => {
    const handler = wrap(z.object({}), async () => {
      throw 'just a string';
    });
    const res = await handler({} as Electron.IpcMainInvokeEvent, {});
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe('UNKNOWN');
      expect(res.error.message).toBe('just a string');
    }
  });

  it('handler 收到 event 参数（M3 修订）', async () => {
    const handler = wrap(z.object({ x: z.number() }), async (input, event) => {
      // event passed through; in test we just check it's the same object reference.
      return { x: input.x, ev: event };
    });
    const fakeEvent = { sender: 'fake' } as unknown as Electron.IpcMainInvokeEvent;
    const res = await handler(fakeEvent, { x: 1 });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect((res.data as { x: number; ev: unknown }).ev).toBe(fakeEvent);
    }
  });
});
