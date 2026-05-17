import type { ZodTypeAny } from 'zod';
import type { ErrCode, IpcResult } from '@shared/ipc/result';
import { ErrCodes } from '@shared/ipc/result';

const KNOWN_CODES = new Set<string>([
  ErrCodes.Validation,
  ErrCodes.NotFound,
  ErrCodes.Conflict,
  ErrCodes.UserCanceled,
]);

/**
 * Wrap a typed IPC handler: validates input via zod, maps repo-layer
 * `throw new Error(ErrCodes.X)` to `IpcResult.error.code`, and returns the
 * IpcResult discriminated union expected by the contract.
 */
export function wrap<S extends ZodTypeAny, R>(
  schema: S,
  fn: (input: S['_output'], event: Electron.IpcMainInvokeEvent) => Promise<R>,
): (event: Electron.IpcMainInvokeEvent, raw: unknown) => Promise<IpcResult<R>> {
  return async (event, raw) => {
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      return {
        ok: false,
        error: {
          code: ErrCodes.Validation,
          message: parsed.error.message,
          // v4 段 follow-up: carry zod issues for field-level UI error mapping.
          details: parsed.error.issues,
        },
      };
    }
    try {
      const data = await fn(parsed.data, event);
      return { ok: true, data };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const code = (KNOWN_CODES.has(message) ? message : ErrCodes.Unknown) as ErrCode;
      return { ok: false, error: { code, message } };
    }
  };
}
