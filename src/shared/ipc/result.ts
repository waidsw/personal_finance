export const ErrCodes = {
  Validation: 'VALIDATION',
  NotFound: 'NOT_FOUND',
  Conflict: 'CONFLICT',
  UserCanceled: 'USER_CANCELED',
  Unknown: 'UNKNOWN',
} as const;
export type ErrCode = (typeof ErrCodes)[keyof typeof ErrCodes];

export interface IpcError {
  code: ErrCode;
  message: string;
  /** Optional structured payload. For VALIDATION errors, handlers attach the
   *  zod ZodIssue[] here so the renderer can map field-level errors by path. */
  details?: unknown;
}

export type IpcResult<T> = { ok: true; data: T } | { ok: false; error: IpcError };
