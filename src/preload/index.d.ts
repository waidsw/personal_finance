import type { ElectronAPI } from '@electron-toolkit/preload';
import type { ChannelName } from '@shared/ipc/channels';

export interface Api {
  invoke<T = unknown>(channel: ChannelName, input?: unknown): Promise<T>;
}

declare global {
  interface Window {
    electron: ElectronAPI;
    api: Api;
  }
}
