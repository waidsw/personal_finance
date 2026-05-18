import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { HashRouter } from 'react-router-dom';
import App from './App';
import { Toaster, pushError } from './components/Toaster';
import { IpcError } from './lib/ipc';
import './styles/styles.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 0, refetchOnWindowFocus: false },
    mutations: {
      onError: (err) => {
        // G2: USER_CANCELED is user-initiated; do not toast.
        if (err instanceof IpcError && err.code === 'USER_CANCELED') return;
        pushError(
          err instanceof Error ? err.message : '保存失败，请稍后重试或检查本地数据文件权限',
        );
      },
    },
  },
});

const root = document.getElementById('root');
if (!root) throw new Error('root element missing');

ReactDOM.createRoot(root).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <HashRouter>
        <App />
      </HashRouter>
      <Toaster />
    </QueryClientProvider>
  </React.StrictMode>,
);
