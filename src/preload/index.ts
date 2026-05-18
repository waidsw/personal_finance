import { contextBridge, ipcRenderer } from 'electron';
import { electronAPI } from '@electron-toolkit/preload';
import type { ChannelName } from '@shared/ipc/channels';

const api = {
  invoke<T = unknown>(channel: ChannelName, input?: unknown): Promise<T> {
    return ipcRenderer.invoke(channel, input) as Promise<T>;
  },
};

contextBridge.exposeInMainWorld('electron', electronAPI);
contextBridge.exposeInMainWorld('api', api);

export type Api = typeof api;
