import type { ChannelName } from '@shared/ipc/channels';
import type { IpcInput, IpcOutput, IpcMap } from '@shared/ipc/contract';
import type { ErrCode, IpcResult } from '@shared/ipc/result';

/** Typed error thrown by `invoke` when an IPC handler returns `{ ok: false }`.
 *  Carries the structured `ErrCode` so UI can branch on it. */
export class IpcError extends Error {
  public readonly code: ErrCode;
  constructor(code: ErrCode, message: string) {
    super(message);
    this.code = code;
    this.name = 'IpcError';
  }
}

/** End-to-end typed IPC invoke. Throws `IpcError` on `{ ok: false }`. */
export async function invoke<C extends keyof IpcMap>(
  channel: C,
  input: IpcInput<C>,
): Promise<IpcOutput<C>> {
  const res = (await window.api.invoke(channel as ChannelName, input)) as IpcResult<IpcOutput<C>>;
  if (!res.ok) throw new IpcError(res.error.code, res.error.message);
  return res.data;
}
